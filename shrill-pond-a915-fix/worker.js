/* =========================================================================
   ANTI-REPETIÇÃO DE IMAGEM (Missão Contínua — Central Offshore, 2026-09-19)
   Causa raiz confirmada ao vivo: TODAS as matérias do PetroNotícias tinham
   image_url idêntica — https://www.petronoticias.com.br/wp-content/uploads/
   2017/04/pn-topo-060417.jpg — o banner/topo do SITE (não uma foto da
   matéria), porque extrairImagemPrincipal() aceita qualquer <img>/og:image
   que não bata no regex de logo/ícone, e "pn-topo" não batia. 7 matérias
   diferentes publicadas com a mesma foto amarela — reproduzido consultando
   a Supabase (articles.image_url) direto. Efeito visível: Home mostrava
   manchete + as 3 laterais, todas do PetroNotícias, com a MESMA imagem.

   Duas camadas de correção, sem inventar imagem nenhuma:
   1) Bloqueio estático — a URL específica já confirmada como banner.
   2) Bloqueio dinâmico — antes de aceitar uma image_url como "foto própria"
      de uma matéria NOVA, conta quantas matérias PUBLICADAS da MESMA fonte
      já usam essa mesma URL exata; se ≥2 (ou seja, essa seria a 3ª),
      trata como banner genérico do site e descarta (vira null). Cobre
      qualquer outro banner de template ainda não identificado por nome,
      de qualquer fonte — não é uma lista fixa por site.
   Quando a imagem é descartada aqui, o front-end já tem fallback contextual
   por categoria (BIBLIOTECA_FOTOGRAFICA_SERVIDOR) — nunca fica sem foto,
   só troca "foto errada" por "foto ilustrativa correta", que é a regra
   pedida (precisão editorial > estética, nunca foto errada só pra evitar
   repetição). */
const IMAGENS_BANNER_CONHECIDAS = new Set([
  "https://www.petronoticias.com.br/wp-content/uploads/2017/04/pn-topo-060417.jpg"
]);

async function imagemPareceBannerRepetidoDaFonte(env, imageUrl, fonte) {
  if (!imageUrl || !fonte) return false;
  if (IMAGENS_BANNER_CONHECIDAS.has(imageUrl)) return true;
  try {
    const resp = await fetch(
      `${env.SUPABASE_URL}/rest/v1/articles?select=id&image_url=eq.${encodeURIComponent(imageUrl)}&image_credit=eq.${encodeURIComponent(fonte)}&status=eq.published&limit=2`,
      { headers: supabaseHeaders(env) }
    );
    if (!resp.ok) return false; // falha de rede nunca bloqueia a coleta
    const linhas = await resp.json();
    return linhas.length >= 2;
  } catch {
    return false; // mesma regra: nunca derruba a coleta por causa disso
  }
}

const ANP_URL =
  "https://www.gov.br/anp/pt-br/canais_atendimento/imprensa/noticias-comunicados";

const PETROBRAS_URL =
  "https://agencia.petrobras.com.br/pt";

  const MME_URL =
  "https://www.gov.br/mme/pt-br/assuntos/noticias";

/* =========================================================================
   FONTES NOVAS — preparadas localmente, NÃO deployadas ainda.
   ANP, Petrobras e MME acima não foram alteradas.
========================================================================= */
const PPSA_API_URL =
  "https://www.presalpetroleo.gov.br/wp-json/wp/v2/posts?per_page=15&_fields=id,date,link,title,excerpt";

const EPE_URL = "https://www.epe.gov.br/pt/imprensa/noticias";

// BUG encontrado e corrigido em 2026-09-15: "/assuntos/noticias" (sem ano)
// hoje é só uma pasta-índice do Plone com links de facetas por ano — não
// tem nenhum artigo individual, então extrairLinksIBAMA() sempre retornava
// 0 itens (confirmado buscando a página real: 0 links de matéria, só
// links de navegação/RSS/atom). Os artigos de verdade ficam na pasta do
// ano corrente (ex.: ".../noticias/2026/slug-da-materia"), daí o ano
// calculado dinamicamente — fixar "2026" quebraria de novo em janeiro.
const IBAMA_URL_BASE = "https://www.gov.br/ibama/pt-br/assuntos/noticias/";
// O ano precisa ser calculado DENTRO da função (ver coletarIBAMA), nunca
// aqui no escopo de módulo: Cloudflare Workers "congela" o relógio durante
// a inicialização do script (fora de um handler de requisição) por
// segurança/determinismo — new Date() nesse ponto retorna a época Unix
// (1970), não a data real. Confirmado em produção: isso quebrou o /run-ibama
// com erro HTTP 404 em ".../noticias/1970" logo após o primeiro deploy
// desta correção.

// ANTAQ (Agência Nacional de Transportes Aquaviários) — nova fonte
// pesquisada e verificada em 2026-09-15 (página real, ativa, estruturada).
// Cobre portos, cabotagem, apoio marítimo — conecta diretamente com
// logística offshore. Mesmo template de link do ANP/MME/IBAMA (título
// dentro do próprio <a>), só muda o caminho da URL.
const ANTAQ_URL = "https://www.gov.br/antaq/pt-br/noticias";

/* =========================================================================
   SOURCE REGISTRY (P1 — Missão Growth Engine, 2026-09-19)
   =========================================================================
   Formaliza as 9 fontes JÁ integradas e testadas — não adiciona nenhuma
   fonte nova nesta rodada (ver docs/SOURCE-REGISTRY.md pro porquê: cada
   fonte nova precisa de verificação manual de estrutura/RSS/API antes de
   virar scraper, "não criar scraper frágil sem necessidade" é regra
   explícita da missão). Isto é METADADO — não substitui as funções
   coletarX() reais, que continuam sendo a lógica de verdade; o registro
   existe pra dar visibilidade (quem é cada fonte, como é coletada, com
   que prioridade) e alimentar avaliarSaudeFontes() sem precisar de
   nenhuma escrita nova em KV (reaproveita a última execução já gravada).
   grupo: em qual invocação agendada a fonte roda de verdade hoje (ver
   executarAtualizacaoPrincipal/NovasFontes/TerceiraFonte acima). */
const FONTES_REGISTRY = [
  {
    id: "anp", nome: "ANP — Agência Nacional do Petróleo, Gás Natural e Biocombustíveis",
    dominio: "gov.br", tipo: "governo", categoria: "regulador", pais: "BR", idioma: "pt",
    prioridade: "alta", confiabilidade: "oficial", metodo_coleta: "HTML scraping",
    endpoint: ANP_URL, grupo: "A", imagem_permitida: true, fonte_primaria: true
  },
  {
    id: "petrobras", nome: "Agência Petrobras",
    dominio: "agencia.petrobras.com.br", tipo: "empresa", categoria: "operadora", pais: "BR", idioma: "pt",
    prioridade: "alta", confiabilidade: "oficial", metodo_coleta: "HTML scraping",
    endpoint: PETROBRAS_URL, grupo: "A", imagem_permitida: true, fonte_primaria: true
  },
  {
    id: "ppsa", nome: "PPSA — Pré-Sal Petróleo S.A.",
    dominio: "presalpetroleo.gov.br", tipo: "governo", categoria: "operadora estatal", pais: "BR", idioma: "pt",
    prioridade: "alta", confiabilidade: "oficial", metodo_coleta: "API JSON (WordPress REST)",
    endpoint: PPSA_API_URL, grupo: "B", imagem_permitida: true, fonte_primaria: true
  },
  {
    id: "epe", nome: "EPE — Empresa de Pesquisa Energética",
    dominio: "epe.gov.br", tipo: "governo", categoria: "pesquisa/planejamento", pais: "BR", idioma: "pt",
    prioridade: "media", confiabilidade: "oficial", metodo_coleta: "HTML scraping",
    endpoint: EPE_URL, grupo: "B", imagem_permitida: true, fonte_primaria: true
  },
  {
    id: "mme", nome: "MME — Ministério de Minas e Energia",
    dominio: "gov.br", tipo: "governo", categoria: "regulador/política pública", pais: "BR", idioma: "pt",
    prioridade: "media", confiabilidade: "oficial", metodo_coleta: "HTML scraping",
    endpoint: MME_URL, grupo: "B", imagem_permitida: true, fonte_primaria: true
  },
  {
    id: "marinha", nome: "Marinha do Brasil",
    dominio: "gov.br", tipo: "governo", categoria: "autoridade marítima", pais: "BR", idioma: "pt",
    prioridade: "media", confiabilidade: "oficial", metodo_coleta: "HTML scraping",
    endpoint: "https://www.gov.br/marinha/pt-br", grupo: "B", imagem_permitida: false, fonte_primaria: true
  },
  {
    id: "antaq", nome: "ANTAQ — Agência Nacional de Transportes Aquaviários",
    dominio: "gov.br", tipo: "governo", categoria: "regulador/logística portuária", pais: "BR", idioma: "pt",
    prioridade: "media", confiabilidade: "oficial", metodo_coleta: "HTML scraping",
    endpoint: ANTAQ_URL, grupo: "B", imagem_permitida: false, fonte_primaria: true
  },
  {
    id: "ibama", nome: "IBAMA — Instituto Brasileiro do Meio Ambiente e dos Recursos Naturais Renováveis",
    dominio: "gov.br", tipo: "governo", categoria: "regulador ambiental/licenciamento", pais: "BR", idioma: "pt",
    prioridade: "media", confiabilidade: "oficial", metodo_coleta: "HTML scraping",
    endpoint: IBAMA_URL_BASE, grupo: "C", imagem_permitida: false, fonte_primaria: true
  },
  {
    id: "petronoticias", nome: "PetroNotícias",
    dominio: "petronoticias.com.br", tipo: "imprensa", categoria: "imprensa especializada", pais: "BR", idioma: "pt",
    prioridade: "media", confiabilidade: "imprensa especializada — não é fonte primária",
    metodo_coleta: "RSS", endpoint: PETRONOTICIAS_FEED_URL, grupo: "C",
    imagem_permitida: true, fonte_primaria: false
  },
  {
    // Verificadas em 2026-09-19 (Source Registry, WebSearch+WebFetch+curl):
    // RSS oficial real, sem bloqueio de bot, conteúdo relevante confirmado
    // manualmente (contratos, resultados, fleet status / FPSO em Guyana-
    // Suriname). Testadas via /run-transocean e /run-sbm-offshore antes de
    // entrar em qualquer grupo agendado — ver docs/SOURCE-REGISTRY.md.
    // imagem_permitida:false por enquanto (domínio ainda não está em
    // DOMINIOS_FOTO_PERMITIDOS do Instagram publisher — não verificado se
    // o RSS traz <enclosure>/imagem própria; decisão separada, futura).
    id: "transocean", nome: "Transocean Ltd.",
    dominio: "investor.deepwater.com", tipo: "empresa", categoria: "drilling contractor", pais: "internacional", idioma: "en",
    prioridade: "alta", confiabilidade: "oficial (IR)", metodo_coleta: "RSS",
    endpoint: TRANSOCEAN_FEED_URL, grupo: "D", imagem_permitida: false, fonte_primaria: true
  },
  {
    id: "sbm_offshore", nome: "SBM Offshore",
    dominio: "sbmoffshore.com", tipo: "empresa", categoria: "FPSO/operadora", pais: "internacional", idioma: "en",
    prioridade: "alta", confiabilidade: "oficial (newsroom)", metodo_coleta: "RSS",
    endpoint: SBM_OFFSHORE_FEED_URL, grupo: "D", imagem_permitida: false, fonte_primaria: true
  },
  {
    // Descoberta em 2026-09-19 investigando o caso Starnav Elektra (ver
    // docs/MISSION-STATE.md) — cobertura cruzada/backup de Petrobras e
    // energia, empresa pública (EBC), reduz dependência única do parser
    // do site da Petrobras. Feed mistura economia geral — não é fonte
    // primária pra assuntos offshore específicos, mas é oficial/confiável.
    id: "agencia_brasil", nome: "Agência Brasil (EBC) — Economia",
    dominio: "agenciabrasil.ebc.com.br", tipo: "governo", categoria: "imprensa pública (backup Petrobras/energia)", pais: "BR", idioma: "pt",
    prioridade: "media", confiabilidade: "oficial (empresa pública), não é fonte primária de assuntos offshore",
    metodo_coleta: "RSS", endpoint: AGENCIA_BRASIL_ECONOMIA_FEED_URL, grupo: "C",
    imagem_permitida: false, fonte_primaria: false
  },
  {
    // Sindicato dos petroleiros do Norte Fluminense — sede em Macaé, cobre
    // a Bacia de Campos. Fonte PRIMÁRIA pra suas próprias pautas/greves/
    // assembleias (é o próprio sujeito da notícia falando). Preenche o gap
    // regional explícito da missão (Macaé/Bacia de Campos nunca teve fonte
    // dedicada). Verificado em 2026-09-19: RSS real, ativo no mesmo dia.
    id: "sindipetro_nf", nome: "Sindipetro NF — Sindicato dos Petroleiros do Norte Fluminense",
    dominio: "sindipetronf.org.br", tipo: "sindicato", categoria: "sindicato regional (Bacia de Campos/Macaé)", pais: "BR", idioma: "pt",
    prioridade: "alta", confiabilidade: "fonte primária (sindicato falando de si mesmo)", metodo_coleta: "RSS",
    endpoint: SINDIPETRO_NF_FEED_URL, grupo: "C", imagem_permitida: false, fonte_primaria: true
  },
  {
    // Federação Única dos Petroleiros — federação nacional (Sindipetro NF é
    // uma de suas filiadas). Cobertura mais ampla que só Bacia de Campos,
    // mas mesma natureza sindical/trabalhista do setor.
    id: "fup", nome: "FUP — Federação Única dos Petroleiros",
    dominio: "fup.org.br", tipo: "sindicato", categoria: "federação nacional sindical (petroleiros)", pais: "BR", idioma: "pt",
    prioridade: "media", confiabilidade: "fonte primária (federação falando de si mesma)", metodo_coleta: "RSS",
    endpoint: FUP_FEED_URL, grupo: "C", imagem_permitida: false, fonte_primaria: true
  },
  {
    // Imprensa especializada em energia, cobertura de mercado (Brent/WTI),
    // regulação e Petrobras. Verificada em 2026-09-19: RSS real, conteúdo
    // publicado no mesmo dia da verificação.
    id: "eixos", nome: "Eixos",
    dominio: "eixos.com.br", tipo: "imprensa", categoria: "imprensa especializada em energia", pais: "BR", idioma: "pt",
    prioridade: "alta", confiabilidade: "imprensa especializada — não é fonte primária", metodo_coleta: "RSS",
    endpoint: EIXOS_FEED_URL, grupo: "C", imagem_permitida: false, fonte_primaria: false
  },
  {
    // Jornal local de Macaé — cobertura geral da cidade, mas a única
    // fonte que pega greve/mobilização hiperlocal da Bacia de Campos que
    // fontes nacionais não cobrem. Baixa precisão bruta (~5% relevante),
    // por isso usa noticiaRelevante() padrão (allow-list), não exclusão.
    id: "noticias_macae", nome: "Notícias Macaé",
    dominio: "noticiasmacae.com", tipo: "imprensa", categoria: "imprensa local (Macaé/Bacia de Campos)", pais: "BR", idioma: "pt",
    prioridade: "media", confiabilidade: "imprensa local — não é fonte primária", metodo_coleta: "RSS",
    endpoint: NOTICIAS_MACAE_FEED_URL, grupo: "C", imagem_permitida: false, fonte_primaria: false
  },
  {
    // Expansão 2026-09-27: a fonte de maior valor editorial das 4 novas.
    // Imprensa especializada BR (Joomla, feed com 200 itens) cobrindo
    // pré-sal, operadoras, apoio marítimo, estaleiro e portos. Teste
    // isolado real: 200 brutos → 10 relevantes → 10 inseridas, todas do
    // setor (pré-sal/Prio/OceanPact/leilão), 190 descartes legítimos de
    // pauta portuária/logística pura.
    id: "portos_navios", nome: "Portos e Navios",
    dominio: "portosenavios.com.br", tipo: "imprensa", categoria: "imprensa especializada (offshore/naval/portuário)", pais: "BR", idioma: "pt",
    prioridade: "alta", confiabilidade: "imprensa especializada — não é fonte primária", metodo_coleta: "RSS",
    endpoint: PORTOS_NAVIOS_FEED_URL, grupo: "E", imagem_permitida: false, fonte_primaria: false
  },
  {
    // Expansão 2026-09-27: pauta majoritariamente ELÉTRICA — entra só
    // como backup de Petrobras/gás (mesmo papel da Agência Brasil).
    // Rendimento baixo por desenho: no teste isolado, 10 brutos → 0
    // relevantes (feed do dia era 100% setor elétrico) — o filtro
    // descartou tudo sem custo de subrequest, exatamente o esperado.
    id: "megawhat", nome: "MegaWhat",
    dominio: "megawhat.uol.com.br", dominio_cdn: "uploads.megawhat.energy", tipo: "imprensa", categoria: "imprensa de energia (backup Petrobras/gás)", pais: "BR", idioma: "pt",
    prioridade: "baixa", confiabilidade: "imprensa especializada — não é fonte primária", metodo_coleta: "RSS",
    endpoint: MEGAWHAT_FEED_URL, grupo: "E", imagem_permitida: true, fonte_primaria: false
  },
  {
    // Expansão 2026-09-27: melhor fonte internacional testada — 100%
    // dedicada a offshore (O&G + eólica offshore + subsea), feed diário.
    // Teste isolado: 10 brutos → 7 relevantes → 7 inseridas, incluindo
    // pauta com gancho BR ("Petrobras and ENH forge oil & gas
    // partnership"). Usa noticiaRelevanteImprensaEn() (allow-list).
    id: "offshore_energy", nome: "Offshore Energy",
    dominio: "offshore-energy.biz", tipo: "imprensa", categoria: "imprensa internacional especializada em offshore", pais: "NL", idioma: "en",
    prioridade: "alta", confiabilidade: "imprensa especializada — não é fonte primária", metodo_coleta: "RSS",
    endpoint: OFFSHORE_ENERGY_FEED_URL, grupo: "D", imagem_permitida: false, fonte_primaria: false
  },
  {
    // Expansão 2026-09-27: cobertura técnica de subsea/ROV/AUV/survey —
    // vocabulário que nenhuma fonte BR do registro cobre com esse foco.
    // Teste isolado: 20 brutos → 10 relevantes → 10 inseridas. Publica
    // também pesquisa oceanográfica pura (larvas em lago africano), por
    // isso allow-list e nunca exclusão.
    id: "marine_tech_news", nome: "Marine Technology News",
    dominio: "marinetechnologynews.com", tipo: "imprensa", categoria: "imprensa internacional (subsea/tecnologia marinha)", pais: "US", idioma: "en",
    prioridade: "media", confiabilidade: "imprensa especializada — não é fonte primária", metodo_coleta: "RSS",
    endpoint: MARINE_TECH_NEWS_FEED_URL, grupo: "E", imagem_permitida: false, fonte_primaria: false
  },
  {
    id: "oe_digital", nome: "OE Digital", dominio: "oedigital.com", tipo: "imprensa", categoria: "imprensa internacional especializada em offshore (Offshore Engineer)", pais: "US", idioma: "en",
    prioridade: "alta", confiabilidade: "imprensa especializada — não é fonte primária", metodo_coleta: "RSS",
    endpoint: OE_DIGITAL_FEED_URL, grupo: "D", imagem_permitida: false, fonte_primaria: false
  },
  {
    id: "world_oil", nome: "World Oil", dominio: "worldoil.com", tipo: "imprensa", categoria: "imprensa internacional de petróleo e gás", pais: "US", idioma: "en",
    prioridade: "media", confiabilidade: "imprensa especializada — não é fonte primária", metodo_coleta: "RSS",
    endpoint: WORLD_OIL_FEED_URL, grupo: "D", imagem_permitida: false, fonte_primaria: false
  }
];

/* Combina o registro (metadado estático) com a ÚLTIMA execução real
   (já gravada em KV por registrarExecucaoEmKV, sem nenhuma escrita nova
   — "ultima_execucao" guarda só 1 registro, sobrescrito a cada grupo que
   roda). Limitação honesta: como só existe esse único registro (não um
   por grupo A/B/C), só as fontes do MESMO grupo da execução mais recente
   têm status HEALTHY/BROKEN de verdade; as demais aparecem como
   SEM_DADO_RECENTE (não é "quebrada", é "não sabemos agora, o último
   snapshot é de outro grupo") — documentado como limitação conhecida em
   docs/SOURCE-REGISTRY.md, não fingida como monitoramento completo. */
function classificarSaudeFontes(ultimaExecucao) {
  return FONTES_REGISTRY.map((fonte) => {
    const mesmoGrupo = ultimaExecucao && ultimaExecucao.grupo === fonte.grupo;
    if (!mesmoGrupo || !ultimaExecucao.resultados || !(fonte.id in ultimaExecucao.resultados)) {
      return { id: fonte.id, nome: fonte.nome, categoria: fonte.categoria, status: "SEM_DADO_RECENTE" };
    }
    const r = ultimaExecucao.resultados[fonte.id];
    const status = r && r.ok !== false ? "HEALTHY" : "BROKEN";
    return {
      id: fonte.id, nome: fonte.nome, categoria: fonte.categoria,
      status,
      erro: status === "BROKEN" ? (r && r.erro) || "erro desconhecido" : null,
      ultima_execucao: ultimaExecucao.fim
    };
  });
}

// Marinha do Brasil: só estas 3 categorias (não a home geral, que mistura
// recrutamento/história/Antártica) — e com filtro MUITO mais restrito que
// o padrão, aplicado abaixo em relevanteMarinha().
const MARINHA_CATEGORIAS = [
  "apoio-acoes-do-estado",
  "seguranca-da-navegacao",
  "transporte-aquaviario"
];

// ─── Exclusão da Conta OW (Play Store / LGPD, 2026-10-24) ─────────────────────
// O Supabase Auth só apaga usuário com privilégio administrativo; a chave fica
// AQUI (Worker Secret), nunca no site nem no app. Regras:
//  - o usuário só pode excluir a PRÓPRIA conta: o id vem do token validado no
//    Supabase (GET /auth/v1/user), nunca do corpo/URL da requisição;
//  - exige login com senha recente (claim amr.timestamp ≤ 10 min): a pessoa
//    digita a senha de novo na página /excluir-conta antes de excluir;
//  - token malformado/vencido é recusado sem chamar o Supabase (anti-abuso);
//  - respostas sem detalhe interno.
const EXCLUSAO_JANELA_SEG = 600;

function decodificarJwtPayload(token) {
  const partes = String(token || "").split(".");
  if (partes.length !== 3 || partes.some(p => !/^[A-Za-z0-9_-]+$/.test(p))) return null;
  try {
    const b64 = partes[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(b64 + "===".slice((b64.length + 3) % 4)));
  } catch { return null; }
}

/** Pré-validação local do token (sem rede). {ok, sub} ou {ok:false, motivo}. */
function avaliarTokenExclusao(token, agoraSeg, supabaseUrl) {
  const p = decodificarJwtPayload(token);
  if (!p || typeof p.sub !== "string" || !/^[0-9a-f-]{36}$/i.test(p.sub)) return { ok: false, motivo: "sessao_invalida" };
  if (p.role !== "authenticated") return { ok: false, motivo: "sessao_invalida" };
  if (typeof p.iss === "string" && supabaseUrl && !p.iss.startsWith(supabaseUrl)) return { ok: false, motivo: "sessao_invalida" };
  if (typeof p.exp !== "number" || p.exp <= agoraSeg) return { ok: false, motivo: "sessao_invalida" };
  const senha = Array.isArray(p.amr) ? p.amr.filter(a => a && a.method === "password" && typeof a.timestamp === "number") : [];
  const ultimo = senha.reduce((m, a) => Math.max(m, a.timestamp), 0);
  if (!ultimo || agoraSeg - ultimo > EXCLUSAO_JANELA_SEG) return { ok: false, motivo: "reautenticar" };
  return { ok: true, sub: p.sub };
}

const CORS_CONTA = {
  "Access-Control-Allow-Origin": "https://ownews.com.br",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Max-Age": "600",
  "Vary": "Origin",
};

function respostaConta(status, corpo) {
  return new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...CORS_CONTA } });
}

async function rotaExcluirConta(request, env, agoraSeg = Math.floor(Date.now() / 1000)) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_CONTA });
  if (request.method !== "POST") return respostaConta(405, { ok: false, erro: "metodo" });
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return respostaConta(503, { ok: false, erro: "indisponivel" });
  const m = /^Bearer\s+(\S+)$/.exec(request.headers.get("Authorization") || "");
  if (!m) return respostaConta(401, { ok: false, erro: "sessao_invalida" });
  const pre = avaliarTokenExclusao(m[1], agoraSeg, env.SUPABASE_URL);
  if (!pre.ok) return respostaConta(401, { ok: false, erro: pre.motivo });
  // O Supabase confirma a sessão (assinatura, revogação) e devolve QUEM é o usuário.
  let usuario;
  try {
    const r = await fetch(env.SUPABASE_URL + "/auth/v1/user", { headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: "Bearer " + m[1] } });
    if (!r.ok) return respostaConta(401, { ok: false, erro: "sessao_invalida" });
    usuario = await r.json();
  } catch { return respostaConta(502, { ok: false, erro: "falha" }); }
  if (!usuario || usuario.id !== pre.sub) return respostaConta(401, { ok: false, erro: "sessao_invalida" });
  try {
    const d = await fetch(env.SUPABASE_URL + "/auth/v1/admin/users/" + encodeURIComponent(usuario.id), {
      method: "DELETE",
      headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY },
    });
    if (!d.ok) return respostaConta(502, { ok: false, erro: "falha" });
  } catch { return respostaConta(502, { ok: false, erro: "falha" }); }
  console.log("conta_excluida");  // sem id/e-mail no log
  return respostaConta(200, { ok: true });
}

// Contas de TESTE para validar a exclusão em produção (admin-only; só @example.com,
// domínio reservado que não recebe e-mail — impossível criar conta "real" por aqui).
async function rotaAdminContaTeste(request, env) {
  if (request.method !== "POST") return respostaConta(405, { ok: false });
  let corpo = {};
  try { corpo = await request.json(); } catch {}
  const email = String(corpo.email || "");
  if (!/^owbuddy-teste-[a-z0-9]{6,20}@example\.com$/.test(email) || typeof corpo.senha !== "string" || corpo.senha.length < 12) {
    return respostaConta(400, { ok: false, erro: "parametros" });
  }
  const r = await fetch(env.SUPABASE_URL + "/auth/v1/admin/users", {
    method: "POST",
    headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: corpo.senha, email_confirm: true, user_metadata: { conta_de_teste: true } }),
  });
  return respostaConta(r.ok ? 200 : 502, { ok: r.ok });
}

const ROTAS_PUBLICAS_COLLECTOR = new Set(["/aeroportos", "/mercado", "/saude", "/offvoos", "/"]);
function tokenAdminValido(request, env) {
  const esperado = env && env.OWNEWS_ADMIN_TOKEN;
  const recebido = request.headers.get("X-OWNews-Token") || "";
  if (!esperado || typeof esperado !== "string" || esperado.length < 24 || recebido.length !== esperado.length) return false;
  let dif = 0;
  for (let i = 0; i < esperado.length; i++) dif |= esperado.charCodeAt(i) ^ recebido.charCodeAt(i);
  return dif === 0;
}

export default {
  async fetch(request, env) {
    env = comOrcamento(env); // /run-* manuais respeitam o mesmo limite de subrequests
    const url = new URL(request.url);

    // Segurança (Missão AdSense 2.1, 2026-10-17): este Worker é público em
    // *.workers.dev. Antes, rotas como /admin/deletar-artigo, /run e
    // /retroprocessar-* aceitavam qualquer requisição (ou só o cabeçalho
    // fixo 'X-OWNews-Internal: 1'). Agora só as leituras públicas usadas
    // pelo site ficam abertas; todo o resto exige o Worker Secret
    // OWNEWS_ADMIN_TOKEN no cabeçalho X-OWNews-Token. Sem secret
    // configurado = tudo fechado (fail closed).
    // Pública, mas autenticada pela SESSÃO do próprio usuário (ver rotaExcluirConta).
    if (url.pathname === "/conta/excluir") return rotaExcluirConta(request, env);

    if (!ROTAS_PUBLICAS_COLLECTOR.has(url.pathname) && !tokenAdminValido(request, env)) {
      return new Response(JSON.stringify({ erro: "não autorizado" }), { status: 401, headers: { "Content-Type": "application/json" } });
    }

    if (url.pathname === "/admin/conta-teste") return rotaAdminContaTeste(request, env);

    if (url.pathname === "/admin/materia-ownews") {
      return rotaAdminMateriaOWNews(request, env);
    }
    // Correção de título (03/11/2026): tradução que muda o sentido ("shedding its stake" → "perda").
    // Só título; valida PT-BR e tamanho; devolve o antigo. Registro público fica em /correcoes.
    if (url.pathname === "/admin/corrigir-titulo" && request.method === "POST") {
      const d = await request.json().catch(() => null);
      const id = d && String(d.id || ''), t = d && String(d.title || '').replace(/\s+/g, ' ').trim();
      if (!/^[0-9a-f-]{36}$/i.test(id) || t.length < 15 || t.length > 170 || idiomaTexto(t) !== 'pt') return Response.json({ ok: false, erro: 'id ou título inválido' }, { status: 400 });
      const r0 = await fetch(`${env.SUPABASE_URL}/rest/v1/articles?select=title&id=eq.${id}`, { headers: supabaseHeaders(env) });
      const antes = r0.ok ? ((await r0.json())[0] || {}).title : null;
      if (!antes) return Response.json({ ok: false, erro: 'não encontrada' }, { status: 404 });
      const r = await fetch(`${env.SUPABASE_URL}/rest/v1/articles?id=eq.${id}`, { method: 'PATCH', headers: { ...supabaseHeaders(env), 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ title: t }) });
      return Response.json({ ok: r.ok, http_status: r.status, antes, depois: t });
    }
    // Pipeline v2 em simulação (somente leitura): lê a pauta, monta o pacote de contexto e, com
    // ?ia=1, redige e avalia — sem gravar no banco nem na memória de pautas.
    if (url.pathname === "/admin/simular-pauta") {
      const alvo = url.searchParams.get("url") || "", fonte = url.searchParams.get("fonte") || "";
      if (!/^https:\/\//.test(alvo) || !fonte) return Response.json({ ok: false, erro: "informe ?url=&fonte=" }, { status: 400 });
      const gasto = { n: 1 };
      const d = await lerNoticia(alvo, fonte);
      const en = FONTES_IDIOMA_EN.has(fonte), tituloOriginal = url.searchParams.get("titulo") || d.title;
      const out = { fonte, titulo_original: tituloOriginal, classe: classeEditorial(fonte, tituloOriginal), selecao: en ? selecaoInternacional(tituloOriginal) : { publicar: noticiaRelevante(tituloOriginal) }, links_primarios: d.linksPrimarios };
      out.imagem = d.imageUrl ? await validarImagemRemota(d.imageUrl) : { ok: false, motivo: 'sem_imagem' };
      gasto.n++;
      let titulo = tituloOriginal, resumo = d.summary;
      if (url.searchParams.get("ia") === "1" && precisaTraduzir(titulo, en)) { gasto.n++; titulo = (await traduzirTituloParaPT(env, titulo)) || titulo; out.titulo_traduzido = titulo; out.fidelidade_traducao = verificarFidelidadeTitulo(tituloOriginal, titulo); }
      if (url.searchParams.get("ia") === "1" && precisaTraduzir(resumo, en)) { gasto.n++; resumo = await traduzirResumoParaPT(env, resumo); }
      const pacote = await montarPacoteContexto(env, { fonte, tituloOriginal, titulo, resumo, linksPrimarios: d.linksPrimarios, url: alvo, gasto });
      out.pacote = Object.assign({}, pacote, { primaria: pacote.primaria && { url: pacote.primaria.url, chars: pacote.primaria.texto.length } });
      out.contexto_redacao = blocoContextoRedacao(pacote);
      if (url.searchParams.get("ia") === "1") {
        const material = en ? (d.content && d.content.length > String(resumo || '').length + 50 ? d.content : resumo) : (d.content || d.summary);
        const c = await gerarCamadaEditorialIA(env, { title: titulo, summary: resumo, content: material }, material, 1, { tituloTraduzido: titulo !== tituloOriginal, contexto: out.contexto_redacao, tituloOriginal });
        gasto.n += c.tentativas || 1;
        out.redacao = c;
        if (c.ok) out.valor = avaliarValorEditorial({ pacote, corpo: c.corpo, fonte, tituloOriginal });
      }
      out.subrequests = gasto.n;
      return Response.json(out);
    }
    // Barreira em teste controlado (não grava nada): {fonte | hash, titulo, buddy, corpo, impacto, resumo, sem_ia}.
    if (url.pathname === "/admin/verificar-fidelidade" && request.method === "POST") {
      const d = await request.json().catch(() => null);
      if (!d) return Response.json({ ok: false, erro: "json" }, { status: 400 });
      let fonteTxt = d.fonte ? String(d.fonte) : null;
      if (!fonteTxt && d.hash && env.BUDDY_IA_DO) {
        const r = await env.BUDDY_IA_DO.get(env.BUDDY_IA_DO.idFromName("global")).fetch("https://buddy-ia.interno/fonte?hash=" + encodeURIComponent(d.hash));
        fonteTxt = r.ok ? (await r.json()).material : null;
      }
      if (!fonteTxt) return Response.json({ ok: false, erro: "sem fonte" }, { status: 400 });
      const b = await barreiraFidelidade(env, (d.veiculo ? 'VEÍCULO DA FONTE: ' + d.veiculo + '\n' : '') + fonteTxt.slice(0, 5500), { titulo: d.titulo, buddy: d.buddy, corpo: d.corpo, impacto: d.impacto, resumo: d.resumo }, { semIA: !!d.sem_ia });
      return Response.json(b);
    }
    // Correção de matéria publicada (texto verificado contra a fonte): mesmos id/slug/URL/imagem/data.
    if (url.pathname === "/admin/corrigir-materia" && request.method === "POST") {
      const d = await request.json().catch(() => null);
      const id = d && String(d.id || '');
      if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ ok: false, erro: 'id inválido' }, { status: 400 });
      const patch = {};
      for (const k of ['title', 'content', 'buddy_summary', 'why_it_matters', 'summary']) if (d[k] !== undefined) patch[k] = d[k] === null ? null : String(d[k]).trim();
      if (!Object.keys(patch).length || Object.values(patch).some((v) => v !== null && (v.length < 15 || idiomaTexto(v) !== 'pt'))) return Response.json({ ok: false, erro: 'campos vazios, curtos ou fora do PT-BR' }, { status: 400 });
      const r0 = await fetch(`${env.SUPABASE_URL}/rest/v1/articles?select=title,content,buddy_summary,why_it_matters,summary&id=eq.${id}`, { headers: supabaseHeaders(env) });
      const antes = r0.ok ? (await r0.json())[0] : null;
      if (!antes) return Response.json({ ok: false, erro: 'não encontrada' }, { status: 404 });
      const r = await fetch(`${env.SUPABASE_URL}/rest/v1/articles?id=eq.${id}`, { method: 'PATCH', headers: { ...supabaseHeaders(env), 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(patch) });
      return Response.json({ ok: r.ok, http_status: r.status, antes });
    }
    // Auditoria do acervo SÓ com as regras determinísticas (custo zero de IA): matéria publicada × fonte arquivada.
    if (url.pathname === "/admin/auditar-fidelidade") {
      const lim = Math.min(40, Number(url.searchParams.get("limite")) || 30), off = Number(url.searchParams.get("offset")) || 0;
      const r = await fetch(`${env.SUPABASE_URL}/rest/v1/articles?select=id,title,hash,summary,buddy_summary,why_it_matters,content&status=eq.published&buddy_source=eq.ownews&order=created_at.desc&limit=${lim}&offset=${off}`, { headers: supabaseHeaders(env) });
      const arts = r.ok ? await r.json() : [];
      const stub = env.BUDDY_IA_DO.get(env.BUDDY_IA_DO.idFromName("global")), out = [];
      let semFonte = 0;
      for (const a of arts) {
        const f = await stub.fetch("https://buddy-ia.interno/fonte?hash=" + encodeURIComponent(a.hash));
        const mat = f.ok ? (await f.json()).material : null;
        if (!mat) { semFonte++; continue; }
        const pr = verificarRelacoesFonte(mat, { titulo: a.title, buddy: a.buddy_summary, corpo: a.content, impacto: a.why_it_matters, resumo: a.summary });
        if (pr.length && url.searchParams.get("detalhe") === "1") {
          // Trechos da fonte e do texto em volta do que foi apontado, para a revisão humana.
          const txt = { titulo: a.title, buddy: a.buddy_summary, corpo: a.content, impacto: a.why_it_matters, resumo: a.summary };
          const perto = (t, chave) => { const i = String(t || '').indexOf(chave); return i < 0 ? null : String(t).slice(Math.max(0, i - 140), i + 100); };
          for (const p of pr) {
            const chave = String(p.trecho || '').match(/\d+(?:[.,]\d+)?/);
            p.no_texto = chave ? perto(txt[p.campo], chave[0]) : String(txt[p.campo] || '').slice(0, 300);
            p.na_fonte = chave ? (perto(mat, chave[0].split(/[.,]/)[0]) || '(número ausente da fonte arquivada)') : null;
          }
        }
        if (pr.length) out.push({ id: a.id, titulo: a.title, problemas: pr });
      }
      return Response.json({ auditadas: arts.length - semFonte, sem_fonte_arquivada: semFonte, suspeitas: out });
    }
    // Auditoria de imagens (somente leitura): notícias publicadas dos últimos N dias com image_url e fonte.
    if (url.pathname === "/admin/auditar-imagens") {
      const dias = Math.min(60, Number(url.searchParams.get("dias")) || 30);
      const desde = new Date(Date.now() - dias * 86400000).toISOString();
      const r = await fetch(`${env.SUPABASE_URL}/rest/v1/articles?select=id,title,image_url,image_credit,original_url,created_at,published_at,buddy_source,editorial_score&status=eq.published&created_at=gte.${encodeURIComponent(desde)}&order=created_at.desc&limit=1000`, { headers: supabaseHeaders(env) });
      return Response.json(r.ok ? await r.json() : { erro: r.status });
    }
    // Recuperação de foto real (04/11/2026): só para matéria SEM imagem ou com imagem que não passa na
    // validação (quebrada/miniatura). Mesma extração + bloqueio de banner repetido + validação dos bytes
    // da coleta. Nunca troca foto válida; só mexe em image_url (título, texto, data, URL intactos).
    if (url.pathname === "/admin/recuperar-imagens" && request.method === "POST") {
      const d = await request.json().catch(() => null);
      const ids = (d && Array.isArray(d.ids) ? d.ids : []).filter((x) => /^[0-9a-f-]{36}$/i.test(x)).slice(0, 8);
      if (!ids.length) return Response.json({ ok: false, erro: "ids" }, { status: 400 });
      const r = await fetch(`${env.SUPABASE_URL}/rest/v1/articles?select=id,original_url,image_url,image_credit&id=in.(${ids.join(',')})`, { headers: supabaseHeaders(env) });
      const out = [];
      for (const a of (r.ok ? await r.json() : [])) {
        try {
          if (a.image_url) { const atual = await validarImagemRemota(decodificarEntidadesUrl(a.image_url)); if (atual.ok) { out.push({ id: a.id, status: 'mantida_foto_valida' }); continue; } }
          const html = await baixarPagina(a.original_url);
          let nova = extrairImagemPrincipal(html, a.original_url);
          if (!nova) { const j = extrairImagemJsonLd(html, a.original_url); nova = j && j.url; }
          if (!nova) { out.push({ id: a.id, status: 'sem_imagem_na_origem' }); continue; }
          nova = decodificarEntidadesUrl(nova);
          if (nova === a.image_url) { out.push({ id: a.id, status: 'mesma_imagem_invalida' }); continue; }
          if (await imagemPareceBannerRepetidoDaFonte(env, nova, a.image_credit)) { out.push({ id: a.id, status: 'banner_repetido', imagem: nova }); continue; }
          const v = await validarImagemRemota(nova);
          if (!v.ok) { out.push({ id: a.id, status: 'recusada', motivo: v.motivo, imagem: nova }); continue; }
          const p = await fetch(`${env.SUPABASE_URL}/rest/v1/articles?id=eq.${a.id}`, { method: 'PATCH', headers: { ...supabaseHeaders(env), 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ image_url: nova }) });
          out.push({ id: a.id, status: p.ok ? 'recuperada' : 'erro_gravacao', antes: a.image_url, imagem: nova, w: v.w, h: v.h });
        } catch (e) { out.push({ id: a.id, status: 'erro', erro: String(e.message).slice(0, 100) }); }
      }
      return Response.json({ ok: true, resultados: out });
    }
    // Dicas Offshore — teste sem envio: a barreira sobre um texto ({t, r, n, f}) ou o ciclo completo.
    if (url.pathname === "/admin/dicas/simular" && request.method === "POST") {
      const d = await request.json().catch(() => null);
      if (!d || !d.t) return Response.json({ ok: false, erro: "informe {t, r, n, f}" }, { status: 400 });
      const v = validarTextoDica(d);
      if (v.veredito === 'PASS' && validadeDicaExpirada(d, Date.now())) { const rv = await revalidarDica(d); if (!rv.ok) return Response.json({ veredito: 'BLOCK', motivos: ['validacao_vencida:' + rv.motivo] }); }
      return Response.json(v);
    }
    if (url.pathname === "/admin/dicas/ciclo") {
      let enviadas = {};
      try { const r = await env.TELEGRAM_AGENDADOR_DO.get(env.TELEGRAM_AGENDADOR_DO.idFromName("global")).fetch("https://agendador.interno/dicas-status"); const j = r.ok ? await r.json() : null; enviadas = j && j.enviadas && Object.keys(j.enviadas).length ? j.enviadas : DICAS_ENVIADAS_ANTES_DO_CATALOGO; } catch { enviadas = DICAS_ENVIADAS_ANTES_DO_CATALOGO; }
      const quando = url.searchParams.get("em") ? Date.parse(url.searchParams.get("em")) : Date.now();
      const e = await escolherDicaValidada(quando, enviadas);
      return Response.json({ dry_run: true, enviaria: e.dica ? textoTelegramDica(e.dica) : null, escolhida: e.dica ? e.dica.id : null, tentativas: e.tentativas, motivo: e.motivo || null, catalogo: resumoCatalogoDicas(quando) });
    }
    if (url.pathname === "/admin/bloqueadas") {
      if (!env.BUDDY_IA_DO) return Response.json({ ok: false, erro: "BUDDY_IA_DO não configurado" });
      const r = await env.BUDDY_IA_DO.get(env.BUDDY_IA_DO.idFromName("global")).fetch("https://buddy-ia.interno/bloqueadas");
      return new Response(r.body, { status: r.status, headers: { "Content-Type": "application/json" } });
    }
    if (url.pathname === "/admin/corrigir-idioma") {
      return rotaAdminCorrigirIdioma(request, env);
    }
    if (url.pathname === "/admin/arquivo-fonte") {
      if (!env.BUDDY_IA_DO) return Response.json({ ok: false, erro: "BUDDY_IA_DO não configurado" });
      const stub = env.BUDDY_IA_DO.get(env.BUDDY_IA_DO.idFromName("global"));
      const h = url.searchParams.get("hash");
      const r = await stub.fetch(h ? "https://buddy-ia.interno/fonte?hash=" + encodeURIComponent(h) : "https://buddy-ia.interno/arquivo-contagem");
      return new Response(r.body, { status: r.status, headers: { "Content-Type": "application/json" } });
    }

    // Trilha de uma pauta (somente leitura): hash, memória de reprovação e
    // registro no banco. Responde "onde a pauta parou" sem gravar nada.
    if (url.pathname === "/admin/pauta") {
      const alvo = url.searchParams.get("url") || "";
      if (!alvo) return Response.json({ ok: false, erro: "informe ?url=" }, { status: 400 });
      const hash = await sha256(alvo);
      let rej = null, artigo = null, tec = null;
      if (env.BUDDY_IA_DO) {
        const r = await env.BUDDY_IA_DO.get(env.BUDDY_IA_DO.idFromName("global")).fetch("https://buddy-ia.interno/rejeicao?hash=" + hash);
        rej = r.ok ? await r.json() : null;
        const t = await env.BUDDY_IA_DO.get(env.BUDDY_IA_DO.idFromName("global")).fetch("https://buddy-ia.interno/tecnica?hash=" + hash);
        tec = t.ok ? await t.json() : null;
      }
      try {
        const r = await fetch(`${env.SUPABASE_URL}/rest/v1/articles?select=id,title,status,buddy_source,published_at,created_at&hash=eq.${hash}&limit=1`, { headers: supabaseHeaders(env) });
        artigo = r.ok ? (await r.json())[0] || null : null;
      } catch { /* leitura opcional */ }
      const valida = rej && typeof rej === "object" && rej.t >= (rej.c === "definitiva" ? BUDDY_IA_REJ_VALIDA_DESDE : BUDDY_IA_REJ_CORRIGIVEL_DESDE) && rej.t >= Date.now() - 3 * 86400000;
      return Response.json({ ok: true, url: alvo, hash, no_banco: artigo, memoria_reprovacao: rej, memoria_vigente: !!valida,
        falha_tecnica: tec, decisao_tecnica: decisaoFalhaTecnica(tec, Date.now()),
        onde_parou: artigo ? (artigo.status === 'published' ? 'publicada' : 'no banco com status ' + artigo.status)
          : valida ? 'memória de reprovação (' + (rej.c || '?') + ': ' + (rej.m || []).join(', ') + ')'
          : tec && decisaoFalhaTecnica(tec, Date.now()) !== 'tentar' ? 'falha técnica (' + tec.e + '), ' + tec.n + ' tentativa(s)'
          : 'ainda não avaliada ou fora do feed/filtro de relevância' });
    }
    // Falha técnica causada por bug NOSSO (ex.: summary nulo, 04/11): limpa o registro só das pautas
    // indicadas, para tentarem de novo na próxima coleta em vez de esperar 24 h.
    if (url.pathname === "/admin/tecnicas/limpar" && request.method === "POST") {
      const d = await request.json().catch(() => null);
      const hs = (d && Array.isArray(d.hashes) ? d.hashes : []).filter((h) => /^[0-9a-f]{64}$/.test(h)).slice(0, 20);
      const stub = env.BUDDY_IA_DO.get(env.BUDDY_IA_DO.idFromName("global"));
      for (const h of hs) await stub.fetch("https://buddy-ia.interno/tecnica?hash=" + h, { method: "DELETE" });
      return Response.json({ ok: true, limpas: hs.length });
    }
    if (url.pathname === "/admin/tecnicas") {
      if (!env.BUDDY_IA_DO) return Response.json({ ok: false, erro: "BUDDY_IA_DO não configurado" });
      const r = await env.BUDDY_IA_DO.get(env.BUDDY_IA_DO.idFromName("global")).fetch("https://buddy-ia.interno/tecnicas");
      return new Response(r.body, { headers: { "Content-Type": "application/json" } });
    }
    if (url.pathname === "/admin/rejeicoes") {
      if (!env.BUDDY_IA_DO) return Response.json({ ok: false, erro: "BUDDY_IA_DO não configurado" });
      const r = await env.BUDDY_IA_DO.get(env.BUDDY_IA_DO.idFromName("global")).fetch("https://buddy-ia.interno/rejeicoes?detalhe=1");
      return new Response(r.body, { headers: { "Content-Type": "application/json" } });
    }

    if (url.pathname === "/admin/buddy-ia") {
      if (!env.BUDDY_IA_DO) return Response.json({ ok: false, erro: "BUDDY_IA_DO não configurado" });
      const stub = env.BUDDY_IA_DO.get(env.BUDDY_IA_DO.idFromName("global"));
      const rota = url.searchParams.get("rodar") === "1" ? "/rodar" + url.search : "/status";
      const r = await stub.fetch("https://buddy-ia.interno" + rota);
      return new Response(r.body, { headers: { "Content-Type": "application/json" } });
    }

    if (url.pathname === "/run-anp") {
      return executarTeste(() => coletarANP(env));
    }

    if (url.pathname === "/run-petrobras") {
      return executarTeste(() => coletarPetrobras(env));
    }

    if (url.pathname === "/run-mme") {
  return executarTeste(() => coletarMME(env));
}

    if (url.pathname === "/run-ppsa") {
      return executarTeste(() => coletarPPSA(env));
    }

    if (url.pathname === "/run-epe") {
      return executarTeste(() => coletarEPE(env));
    }

    if (url.pathname === "/run-marinha") {
      return executarTeste(() => coletarMarinha(env));
    }

    if (url.pathname === "/run-ibama") {
      return executarTeste(() => coletarIBAMA(env));
    }

    if (url.pathname === "/run-antaq") {
      return executarTeste(() => coletarANTAQ(env));
    }

    if (url.pathname === "/debug-relevancia") {
      const fonteParam = url.searchParams.get("fonte") || "antaq";
      return executarTeste(async () => {
        let brutos;
        if (fonteParam === "antaq") { brutos = extrairItensANTAQApi(await baixarPagina(ANTAQ_API_URL)); }
        else if (fonteParam === "mme") { const html = await baixarPagina(MME_URL); brutos = extrairLinksMME(html); }
        else if (fonteParam === "anp") { const html = await baixarPagina(ANP_URL); brutos = extrairLinksANP(html); }
        else if (fonteParam === "petrobras") { brutos = extrairLinksPetrobras(await baixarPagina(PETROBRAS_URL)); }
        else return { ok: false, erro: "fonte não suportada neste debug" };
        return { ok: true, itens: brutos.map((b) => ({ titulo: b.title, passou: noticiaRelevante(b.title) })) };
      });
    }

    if (url.pathname === "/run-petronoticias") {
      return executarTeste(() => coletarPetroNoticias(env));
    }

    // Novas fontes internacionais (2026-09-19, Source Registry) — testadas
    // isoladas antes de entrar em qualquer grupo agendado, mesma disciplina
    // já usada pro IBAMA/Marinha/ANTAQ.
    if (url.pathname === "/run-transocean") {
      return executarTeste(() => coletarTransocean(env));
    }

    if (url.pathname === "/run-sbm-offshore") {
      return executarTeste(() => coletarSBMOffshore(env));
    }


    if (url.pathname === "/run-agencia-brasil") {
      return executarTeste(() => coletarAgenciaBrasilEconomia(env));
    }

    // Fontes sindicais (2026-09-19 — gap regional/Bacia de Campos/Macaé),
    // testadas isoladas antes de entrar em qualquer grupo agendado.
    if (url.pathname === "/run-sindipetro-nf") {
      return executarTeste(() => coletarSindipetroNF(env));
    }

    if (url.pathname === "/run-fup") {
      return executarTeste(() => coletarFUP(env));
    }

    if (url.pathname === "/run-eixos") {
      return executarTeste(() => coletarEixos(env));
    }

    // Expansão do Source Registry (2026-09-27): endpoints isolados de
    // teste, mesma disciplina de sempre (testar sozinho antes de entrar
    // em qualquer grupo agendado).
    if (url.pathname === "/run-portos-navios") {
      return executarTeste(() => coletarPortosENavios(env));
    }

    if (url.pathname === "/run-megawhat") {
      return executarTeste(() => coletarMegaWhat(env));
    }

    if (url.pathname === "/run-oe-digital") return executarTeste(() => coletarOEDigital(env));
    if (url.pathname === "/run-world-oil") return executarTeste(() => coletarWorldOil(env));
    if (url.pathname === "/run-offshore-energy") {
      return executarTeste(() => coletarOffshoreEnergy(env));
    }

    if (url.pathname === "/run-marine-tech-news") {
      return executarTeste(() => coletarMarineTechnologyNews(env));
    }

    if (url.pathname === "/run-noticias-macae") {
      return executarTeste(() => coletarNoticiasMacae(env));
    }


    if (url.pathname === "/run-offvoos") {
      await garantirOffVoosPollerAtivo(env);
      return executarTeste(() => coletarTodosOffVoos(env));
    }

    if (url.pathname === "/offvoos") {
      await garantirOffVoosPollerAtivo(env);
      const snapshot = await obterSnapshotOffVoosDoKV(env);
      return Response.json(
        { ok: true, snapshot },
        { headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    if (url.pathname === "/run-mercado") {
      await garantirMercadoPollerAtivo(env);
      return executarTeste(() => coletarTodoMercado(env));
    }

    if (url.pathname === "/mercado") {
      await garantirMercadoPollerAtivo(env);
      const snapshot = await obterSnapshotMercadoDoKV(env);
      return Response.json(
        { ok: true, snapshot },
        { headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    // Correção pontual, única, de 2026-09-17 (auditoria do pipeline P0):
    // 10 artigos da ANTAQ foram inseridos por uma versão anterior do
    // coletor com published_at = hora de processamento (bug já corrigido
    // — ver dataEditorial em processarNoticias), em vez da data real da
    // matéria. Como esses títulos são ruído institucional (audiência/
    // consulta pública) e agora são corretamente rejeitados por
    // noticiaRelevante, nunca mais seriam reprocessados pelo fluxo normal
    // pra se autocorrigir. Datas reais confirmadas manualmente via
    // datePublished (JSON-LD) de cada página em 2026-09-17. Idempotente
    // (dá pra rodar de novo sem efeito colateral) e não apaga nada — só
    // corrige published_at/original_published_at pras datas reais.
    if (url.pathname === "/corrigir-datas-legado-antaq-20260917") {
      return executarTeste(async () => {
        const CORRECOES = [
          { id: "aee1e2aa-f42d-4416-8cd4-3c11c1b43e78", data: "2026-07-23T19:56:24+00:00" },
          { id: "adb2ef23-20e9-410e-9bd5-30bcb09ccccb", data: "2026-07-24T19:04:00+00:00" },
          { id: "acbacf65-dd42-49a1-9790-0e490d7246e2", data: "2026-07-29T11:23:00+00:00" },
          { id: "92b121fd-1f73-4149-b7d2-dc6d0c5c7c6d", data: "2026-08-11T22:04:09+00:00" },
          { id: "8e1a9a51-a416-46c0-927b-ea07569f758f", data: "2026-08-12T16:00:00+00:00" },
          { id: "211c200b-1875-410c-a0d3-fe15027abc9f", data: "2026-08-18T16:36:00+00:00" },
          { id: "ebbbbdf6-6dac-4cf5-82d1-776ea24c6720", data: "2026-08-19T19:08:00+00:00" },
          { id: "9ea368ec-c680-4c67-bd8d-f24b0c279aff", data: "2026-08-20T21:10:00+00:00" },
          { id: "5e77d2f5-5121-4244-b683-c848374c2f87", data: "2026-08-31T19:26:11+00:00" },
          { id: "9f6dd710-675f-40e1-8632-ee1e946aecd8", data: "2026-09-03T17:34:00+00:00" }
        ];
        validarAmbiente(env);
        const resultados = [];
        for (const c of CORRECOES) {
          const resp = await fetch(
            `${env.SUPABASE_URL}/rest/v1/articles?id=eq.${encodeURIComponent(c.id)}`,
            {
              method: "PATCH",
              headers: { ...supabaseHeaders(env), "Content-Type": "application/json" },
              body: JSON.stringify({ published_at: c.data, original_published_at: c.data })
            }
          );
          resultados.push({ id: c.id, ok: resp.ok, status: resp.status });
        }
        return { ok: true, corrigidos: resultados };
      });
    }

    // Diagnóstico manual do radar do Telegram — chama o orquestrador de
    // verdade (pode enviar de verdade se houver candidato elegível e
    // TELEGRAM_DRY_RUN="false"). Existe pra operação futura, não foi
    // chamada nesta ativação ("não force uma postagem só pra testar").
    if (url.pathname === "/run-telegram") {
      return executarTeste(() => executarRadarTelegram(env));
    }

if (url.pathname === "/teste-materia") {
  const urlMateria = url.searchParams.get("url");

  if (!urlMateria) {
    return Response.json({
      ok: false,
      erro: "Informe ?url=URL_DA_MATERIA"
    });
  }

  try {
    const detalhes = await lerNoticia(urlMateria, "Teste");

    return Response.json({
      ok: true,
      detalhes
    });
  } catch (erro) {
    return Response.json({
      ok: false,
      erro: erro.message
    });
  }
}

 if (url.pathname === "/saude") {
  await garantirEditorialPollerAtivo(env);
  return Response.json(await avaliarSaudeEditorial(env));
}

 if (url.pathname === "/debug-newsletter-agendador") {
  if (!env.NEWSLETTER_DO) return Response.json({ ok: false, erro: "NEWSLETTER_DO não disponível" });
  const id = env.NEWSLETTER_DO.idFromName("global");
  const stub = env.NEWSLETTER_DO.get(id);
  const resp = await stub.fetch("https://newsletter-agendador.interno/debug");
  return new Response(resp.body, { headers: { "Content-Type": "application/json" } });
}

 if (url.pathname === "/apply-migration-buddy") {
  // Tenta aplicar MIGRATION-BUDDY-EXPLICA.sql via Supabase exec_sql RPC.
  // Endpoint seguro: só executa ADD COLUMN IF NOT EXISTS (idempotente).
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return Response.json({ ok: false, erro: 'Supabase não configurado' });
  const SQL = `ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS buddy_summary text, ADD COLUMN IF NOT EXISTS why_it_matters text, ADD COLUMN IF NOT EXISTS buddy_source text, ADD COLUMN IF NOT EXISTS buddy_reviewed_at timestamptz`;
  const tentativas = [];

  // Tentativa 1: /rest/v1/rpc/exec_sql
  try {
    const r1 = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/exec_sql`, {
      method: 'POST',
      headers: { ...supabaseHeaders(env), 'Content-Type': 'application/json' },
      body: JSON.stringify({ sql: SQL })
    });
    const t1 = await r1.text().catch(() => '');
    tentativas.push({ via: 'rpc/exec_sql', status: r1.status, body: t1.slice(0,200) });
    if (r1.ok) return Response.json({ ok: true, via: 'rpc/exec_sql', status: r1.status });
  } catch(e) { tentativas.push({ via: 'rpc/exec_sql', erro: e.message }); }

  // Tentativa 2: /rest/v1/rpc/query (alias em alguns projetos)
  try {
    const r2 = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/query`, {
      method: 'POST',
      headers: { ...supabaseHeaders(env), 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: SQL })
    });
    const t2 = await r2.text().catch(() => '');
    tentativas.push({ via: 'rpc/query', status: r2.status, body: t2.slice(0,200) });
    if (r2.ok) return Response.json({ ok: true, via: 'rpc/query', status: r2.status });
  } catch(e) { tentativas.push({ via: 'rpc/query', erro: e.message }); }

  // Tentativa 3: endpoint pg admin (versões mais novas do Supabase)
  const projectRef = env.SUPABASE_URL.match(/https:\/\/([^.]+)\.supabase\.co/)?.[1];
  if (projectRef) {
    try {
      const r3 = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: SQL })
      });
      const t3 = await r3.text().catch(() => '');
      tentativas.push({ via: 'api.supabase.com/database/query', status: r3.status, body: t3.slice(0,200) });
      if (r3.ok) return Response.json({ ok: true, via: 'api.supabase.com', status: r3.status });
    } catch(e) { tentativas.push({ via: 'api.supabase.com', erro: e.message }); }
  }

  return Response.json({
    ok: false,
    instrucao: 'Nenhuma das tentativas automáticas funcionou. Aplique docs/MIGRATION-BUDDY-EXPLICA.sql manualmente no Supabase SQL Editor.',
    tentativas
  }, { status: 503 });
}

 if (url.pathname === "/debug-patch-buddy") {
  // Testa PATCH real: busca um artigo, patcha buddy_summary, lê de volta para confirmar.
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return Response.json({ ok: false, erro: 'Supabase não configurado' });
  const fetchR = await fetch(
    `${env.SUPABASE_URL}/rest/v1/articles?select=id,title,buddy_summary,why_it_matters&status=eq.published&buddy_summary=is.null&limit=1`,
    { headers: supabaseHeaders(env) }
  );
  if (!fetchR.ok) return Response.json({ ok: false, passo: 'fetch', status: fetchR.status, body: await fetchR.text().catch(()=>'') });
  const [artigo] = await fetchR.json();
  if (!artigo) return Response.json({ ok: false, passo: 'sem_artigos' });

  const testVal = 'TESTE_PATCH_' + Date.now();
  const patchR = await fetch(
    `${env.SUPABASE_URL}/rest/v1/articles?id=eq.${encodeURIComponent(artigo.id)}`,
    { method: 'PATCH', headers: { ...supabaseHeaders(env), 'Content-Type': 'application/json', 'Prefer': 'return=representation' }, body: JSON.stringify({ buddy_summary: testVal }) }
  );
  const patchStatus = patchR.status;
  const patchBody = await patchR.text().catch(() => '');

  // Lê de volta para confirmar
  const confirmR = await fetch(
    `${env.SUPABASE_URL}/rest/v1/articles?select=id,buddy_summary&id=eq.${encodeURIComponent(artigo.id)}`,
    { headers: supabaseHeaders(env) }
  );
  const confirmBody = await confirmR.text().catch(() => '');

  return Response.json({ ok: patchR.ok, artigo_id: artigo.id, patch_status: patchStatus, patch_body: patchBody.slice(0,300), confirm_body: confirmBody.slice(0,300) });
}

 if (url.pathname === "/retroprocessar-buddy-impact") {
  // Missão AdSense 2.1: desativada — gravava Buddy extrativo (frases da
  // fonte) e impacto de template no banco. Substituída por /admin/buddy-ia
  // (IA + gate QUALIDADE EDITORIAL 2.1, com teto diário).
  return Response.json({ ok: false, erro: "rota desativada na Missão AdSense 2.1 — use /admin/buddy-ia?rodar=1&limite=N" }, { status: 410 });
}

 if (url.pathname === "/limpar-buddy-invalido") {
  // Zera buddy_summary/why_it_matters de artigo específico com valor inválido/teste.
  // GET /limpar-buddy-invalido?id=<uuid>
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return Response.json({ ok: false, erro: "Supabase não configurado" });
  const artigoId = url.searchParams.get("id");
  if (!artigoId) return Response.json({ ok: false, erro: "id obrigatório" });
  const pr = await fetch(
    `${env.SUPABASE_URL}/rest/v1/articles?id=eq.${encodeURIComponent(artigoId)}&buddy_source=eq.sem_material`,
    { method: 'PATCH', headers: { ...supabaseHeaders(env), 'Content-Type': 'application/json', 'Prefer': 'return=minimal' }, body: JSON.stringify({ buddy_summary: null, why_it_matters: null }) }
  );
  return Response.json({ ok: pr.ok, status: pr.status });
}

 if (url.pathname === "/audit-buddy-coverage") {
  // Retorna cobertura de buddy_summary e why_it_matters nos últimos 30 dias.
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return Response.json({ ok: false, erro: "Supabase não configurado" });
  try {
    const d30 = new Date(Date.now() - 30 * 86400000).toISOString();
    const d7  = new Date(Date.now() - 7  * 86400000).toISOString();
    const [r30, r7] = await Promise.all([
      fetch(`${env.SUPABASE_URL}/rest/v1/articles?select=id,buddy_summary,why_it_matters&status=eq.published&published_at=gte.${encodeURIComponent(d30)}&limit=500`, { headers: supabaseHeaders(env) }),
      fetch(`${env.SUPABASE_URL}/rest/v1/articles?select=id,buddy_summary,why_it_matters&status=eq.published&published_at=gte.${encodeURIComponent(d7)}&limit=200`, { headers: supabaseHeaders(env) }),
    ]);
    if (!r30.ok || !r7.ok) {
      const eText = await (!r30.ok ? r30 : r7).text().catch(() => '');
      const migracao_pendente = eText.includes('42703') || eText.includes('does not exist');
      return Response.json({
        ok: false,
        migracao_pendente,
        instrucao: migracao_pendente ? 'Aplique docs/MIGRATION-BUDDY-EXPLICA.sql no Supabase SQL Editor antes de retroprocessar.' : 'Erro Supabase inesperado.',
        detalhe: eText.slice(0, 300)
      });
    }
    const a30 = await r30.json();
    const a7  = await r7.json();
    const calc = (arr) => {
      const comBuddy   = arr.filter(a => a.buddy_summary   && a.buddy_summary.length   > 30).length;
      const comImpacto = arr.filter(a => a.why_it_matters  && a.why_it_matters.length  > 30).length;
      const ambos      = arr.filter(a => a.buddy_summary   && a.buddy_summary.length   > 30 &&
                                         a.why_it_matters  && a.why_it_matters.length  > 30).length;
      return {
        total: arr.length,
        ambos_validos: ambos,
        so_buddy:      comBuddy - ambos,
        so_impacto:    comImpacto - ambos,
        nenhum:        arr.length - comBuddy - comImpacto + ambos,
        com_buddy: comBuddy,
        com_impacto: comImpacto,
        pct_ambos:   arr.length ? Math.round(ambos / arr.length * 100)      : 0,
        pct_buddy:   arr.length ? Math.round(comBuddy / arr.length * 100)   : 0,
        pct_impacto: arr.length ? Math.round(comImpacto / arr.length * 100) : 0,
      };
    };
    return Response.json({ ok: true, ultimos_30d: calc(a30), ultimos_7d: calc(a7) });
  } catch(e) {
    return Response.json({ ok: false, erro: e.message }, { status: 500 });
  }
}

 if (url.pathname === "/api/gate-editorial" && request.method === "GET") {
  if (request.headers.get('X-OWNews-Internal') !== '1') {
    return new Response(JSON.stringify({ erro: "não autorizado" }), { status: 401, headers: { "Content-Type": "application/json" } });
  }
  const stats = await obterGateEditorialStats(env);
  return new Response(JSON.stringify(stats || {}), { headers: { "Content-Type": "application/json; charset=UTF-8", "Cache-Control": "no-store" } });
}

 if (url.pathname === "/gerar-draft-newsletter") {
  if (!env.PERGUNTE_IA_KV) return Response.json({ ok: false, erro: "PERGUNTE_IA_KV não disponível" });
  try {
    const resultado = await gerarDraftNewsletter(env);
    return Response.json(resultado);
  } catch(e) {
    return Response.json({ ok: false, erro: e.message, stack: e.stack }, { status: 500 });
  }
}

 if (url.pathname === "/debug-agendador" || url.pathname === "/reset-agendador-alarm") {
  if (!env.TELEGRAM_AGENDADOR_DO) return Response.json({ ok: false, erro: "TELEGRAM_AGENDADOR_DO não disponível" });
  const id = env.TELEGRAM_AGENDADOR_DO.idFromName("global");
  const stub = env.TELEGRAM_AGENDADOR_DO.get(id);
  const route = url.pathname === "/reset-agendador-alarm" ? "/reset-alarm" : "/debug";
  const resp = await stub.fetch("https://telegram-agendador.interno" + route);
  return new Response(resp.body, { headers: { "Content-Type": "application/json" } });
}

 if (url.pathname === "/aeroportos") {
  await garantirOffVoosPollerAtivo(env);
  const resultado = await consultarAeroportos(env);
  // KV Budget 2.1: antes gravava a CADA requisição (cada aba aberta da Home
  // = ~144 PUTs/dia). Agora só regrava se o snapshot salvo tem > 30 min
  // (<= 48 PUTs/dia, independente do tráfego). Leitura de KV é barata.
  try {
    const salvo = env.SAUDE_KV ? await env.SAUDE_KV.get("aeroportos_snapshot", "json") : null;
    const idadeMs = salvo && salvo.fetched_at ? Date.now() - new Date(salvo.fetched_at).getTime() : Infinity;
    if (!(idadeMs < 30 * 60000)) await salvarSnapshotAeroportosNoKV(env, resultado);
  } catch { /* observabilidade nunca derruba a rota */ }
  return Response.json(resultado, {
    headers: {
      "Access-Control-Allow-Origin": "*"
    }
  });
}

    if (url.pathname === "/run") {
      try {
        const resultado = await executarAtualizacaoPrincipal(env);
        await acumularGateEditorial(env, resultado.resultados);
        return Response.json(resultado);
      } catch (e) {
        return Response.json({ ok: false, erro: e.message }, { status: 500 });
      }
    }

    if (url.pathname === "/agenda/scan-agora") {
      try {
        // Remove throttle key so the scan runs immediately
        if (env.SAUDE_KV) await env.SAUDE_KV.delete('agenda_scan_ultima');
        const resultado = await agendaEscanearFontes(env);
        return Response.json({ ok: true, resultado });
      } catch (e) {
        return Response.json({ ok: false, erro: e.message }, { status: 500 });
      }
    }

    // Revisão editorial — acesso interno via CC proxy (cabeçalho X-OWNews-Internal)
    if (url.pathname === "/revisao" && request.method === "GET") {
      if (request.headers.get('X-OWNews-Internal') !== '1') {
        return Response.json({ erro: 'Não autorizado' }, { status: 403 });
      }
      try {
        const resp = await fetch(
          `${env.SUPABASE_URL}/rest/v1/articles?select=id,title,summary,image_credit,original_url,published_at,score_reason&status=in.(draft,rejected)&is_sensitive=eq.true&order=published_at.desc&limit=20`,
          { headers: supabaseHeaders(env) }
        );
        if (!resp.ok) return Response.json({ total: 0, artigos: [], erro: `Supabase HTTP ${resp.status}` });
        const artigos = await resp.json();
        return Response.json({ total: artigos.length, artigos });
      } catch (e) {
        return Response.json({ total: 0, artigos: [], erro: String(e.message).slice(0, 100) });
      }
    }

    if (url.pathname === "/revisao/acao" && request.method === "POST") {
      if (request.headers.get('X-OWNews-Internal') !== '1') {
        return Response.json({ erro: 'Não autorizado' }, { status: 403 });
      }
      try {
        const { id, acao } = await request.json();
        if (!id || !acao) return Response.json({ ok: false, erro: 'id e acao são obrigatórios' }, { status: 400 });
        if (acao === 'publicar') {
          const resp = await fetch(
            `${env.SUPABASE_URL}/rest/v1/articles?id=eq.${encodeURIComponent(id)}`,
            {
              method: 'PATCH',
              headers: { ...supabaseHeaders(env), 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
              body: JSON.stringify({ status: 'published', is_sensitive: false })
            }
          );
          if (!resp.ok) { const d = await resp.text(); return Response.json({ ok: false, erro: d.slice(0, 100) }); }
          return Response.json({ ok: true, acao: 'publicado' });
        } else if (acao === 'descartar') {
          const resp = await fetch(
            `${env.SUPABASE_URL}/rest/v1/articles?id=eq.${encodeURIComponent(id)}`,
            {
              method: 'PATCH',
              headers: { ...supabaseHeaders(env), 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
              body: JSON.stringify({ status: 'rejected', is_sensitive: false })
            }
          );
          if (!resp.ok) { const d = await resp.text(); return Response.json({ ok: false, erro: d.slice(0, 100) }); }
          return Response.json({ ok: true, acao: 'descartado' });
        } else {
          return Response.json({ ok: false, erro: 'acao inválida — use publicar ou descartar' }, { status: 400 });
        }
      } catch (e) {
        return Response.json({ ok: false, erro: String(e.message).slice(0, 100) }, { status: 500 });
      }
    }

    // S6 (2026-10-05): métricas agregadas de usuários OWBuddy — acesso interno via CC
    if (url.pathname === "/buddy-usuarios" && request.method === "GET") {
      if (request.headers.get('X-OWNews-Internal') !== '1') {
        return Response.json({ erro: 'Não autorizado' }, { status: 403 });
      }
      try {
        if (!env.SUPABASE_SERVICE_ROLE_KEY) {
          return Response.json({ erro: 'SUPABASE_SERVICE_ROLE_KEY não configurada' }, { status: 500 });
        }
        // Admin API retorna todos os usuários com paginação
        const resp = await fetch(
          `${env.SUPABASE_URL}/auth/v1/admin/users?page=1&per_page=1000`,
          { headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` } }
        );
        if (!resp.ok) {
          return Response.json({ erro: `Auth admin HTTP ${resp.status}` }, { status: 500 });
        }
        const { users = [] } = await resp.json();
        // Métricas agregadas — nunca expor dados individuais
        let comEscala = 0, comCerts = 0, comChecklist = 0, comPrefs = 0, comBuddy = 0;
        for (const u of users) {
          const m = u.raw_user_meta_data || {};
          if (m.escala_config || m.ownews_minha_escala) comEscala++;
          if (Array.isArray(m.certificados) && m.certificados.length > 0) comCerts++;
          if (m.ownews_checklist_mala?.ciclo) comChecklist++;
          if (m.ownews_buddy_prefs) comPrefs++;
          if (m.escala_config || m.ownews_minha_escala || m.ownews_buddy_prefs) comBuddy++;
        }
        return Response.json({
          total: users.length,
          com_escala: comEscala,
          com_certs: comCerts,
          com_checklist: comChecklist,
          com_prefs: comPrefs,
          com_buddy: comBuddy,
          gerado_em: new Date().toISOString(),
        });
      } catch (e) {
        return Response.json({ erro: String(e.message).slice(0, 120) }, { status: 500 });
      }
    }

    if (url.pathname === "/run-novas-fontes") {
      return executarTeste(() => executarAtualizacaoNovasFontes(env));
    }

    if (url.pathname === "/run-editorial-hora") {
      await garantirEditorialPollerAtivo(env);
      return Response.json({ ok: true, mensagem: "Poller horário ativado/verificado — a varredura roda no próprio Alarm, não nesta chamada." });
    }

    if (url.pathname === "/reprocessar-artigos-corrompidos") {
      return executarTeste(() => reprocessarArtigosCorrompidos(env));
    }

    if (url.pathname === "/corrigir-titulos-en") {
      return executarTeste(() => corrigirTitulosEmIngles(env));
    }

    if (url.pathname === "/corrigir-body-en") {
      return executarTeste(() => corrigirBodyEmIngles(env));
    }

    if (url.pathname === "/corrigir-imagens-banner") {
      return executarTeste(() => corrigirImagensBannerRepetidas(env));
    }

    if (url.pathname === "/corrigir-fontes-internacionais-teste") {
      return executarTeste(() => corrigirFontesInternacionaisTeste(env));
    }

    if (url.pathname === "/admin/deletar-artigo") {
      const id = url.searchParams.get("id");
      if (!id) return Response.json({ ok: false, erro: "faltou ?id=" }, { status: 400 });
      return executarTeste(() => deletarArtigoPorId(env, id));
    }

    if (url.pathname === "/admin/limpar-imagem") {
      const id = url.searchParams.get("id");
      if (!id) return Response.json({ ok: false, erro: "faltou ?id=" }, { status: 400 });
      return executarTeste(() => limparImagemPorId(env, id));
    }

    if (url.pathname === "/admin/backfill-imagens") {
      const limiteParam = url.searchParams.get("limite");
      const limite = limiteParam ? Math.min(Math.max(parseInt(limiteParam, 10) || 10, 1), 20) : 10;
      return executarTeste(() => backfillImagensFaltantes(env, limite));
    }

    return Response.json({
      sistema: "OWNews Automation",
      status: "ONLINE",
      supabase_url: !!env.SUPABASE_URL,
      supabase_secret: !!env.SUPABASE_SERVICE_ROLE_KEY,
      fontes_automaticas: ["ANP", "Petrobras", "MME", "PPSA", "EPE", "Marinha do Brasil", "ANTAQ"],
      fontes_grupo_c_varredura_horaria: ["IBAMA", "PetroNotícias"]
    });
  },

  // Duas invocações separadas (mesmo horário/hora, minuto diferente) —
  // cada uma com seu próprio orçamento de subrequests do Cloudflare
  // Workers. Rodar ANP+Petrobras+MME+PPSA+EPE juntos numa invocação só
  // estourava o limite ("Too many subrequests by single Worker
  // invocation") antes mesmo de PPSA/EPE conseguirem inserir algo.
  async scheduled(event, env, ctx) {
    const grupo = event.cron === "20 8,11,14,17,20,22 * * *" ? "B" : "A";
    // Missão AdSense 2.1: garante que o Alarm do BuddyIAPoller existe.
    ctx.waitUntil(garantirBuddyIAPollerAtivo(env));

    // Observabilidade adicionada em 2026-09-17 (P0.3 — /saude precisa provar
    // execução real, não só inferir por data de artigo). Grava em KV
    // (SAUDE_KV) o resultado bruto de cada execução — nunca pode quebrar o
    // coletor nem o Telegram, por isso tudo dentro do próprio try/catch e
    // isolado da lógica principal.
    ctx.waitUntil((async () => {
      const inicio = Date.now();
      let resultado = null;
      let erro = null;
      const envExec = comOrcamento(env);
      try {
        resultado = grupo === "B"
          ? await executarAtualizacaoNovasFontes(envExec)
          : await executarAtualizacaoPrincipal(envExec); // "50 ..." — horário original, Grupo A.
      } catch (e) {
        erro = e.message;
        console.error("[collector] erro na coleta principal:", e.message);
      }

      const fim = Date.now();
      await registrarExecucaoEmKV(env, {
        grupo,
        trigger_cron: event.cron,
        origem: "cron",
        inicio: new Date(inicio).toISOString(),
        fim: new Date(fim).toISOString(),
        duracao_ms: fim - inicio,
        orcamento: { limite: ORC_LIMITE, usados: envExec.__orc.usados, adiadas: envExec.__orc.adiadas },
        resultados: resultado ? resultado.resultados : null,
        funil: resultado ? resultado.funil : null,
        erro
      });
      if (resultado) await acumularGateEditorial(env, resultado.resultados, envExec.__orc);

      // Telegram roda DEPOIS da coleta (pra ver os artigos recém-inseridos
      // nesta mesma execução), sempre, mesmo que a coleta principal tenha
      // dado erro — e nunca deixa um erro do Telegram virar erro do
      // scheduled() (ver blindagem própria dentro de executarRadarTelegram).
      try {
        await executarRadarTelegram(env);
      } catch (e) {
        console.error("[Telegram] erro não tratado, ignorado com segurança:", e.message);
      }
      // Mantém o agendador diário do Telegram ativo (boletim 06:23 + dica 12:00).
      // NÃO usa cron trigger — usa Alarm de Durable Object (conta já está
      // no limite 5/5 do plano Free). Idempotente: o DO só agenda o alarme
      // na primeira chamada; chamadas subsequentes retornam ok imediato.
      await garantirTelegramAgendadorAtivo(env);
      // Mantém o agendador semanal da newsletter ativo (draft todo domingo 20:05 UTC).
      // Mesmo padrão do TelegramAgendadorPoller — DO alarm, nunca cron trigger.
      await garantirNewsletterAgendadorAtivo(env);
    })());
  }
};

async function executarTeste(funcao) {
  try {
    const resultado = await funcao();
    return Response.json(resultado);
  } catch (erro) {
    console.error(erro);
    return Response.json(
      { ok: false, erro: erro.message },
      { status: 500 }
    );
  }
}

// Grupo A: ANP + Petrobras + MME — exatamente como sempre foi, sem
// nenhuma alteração de comportamento. ~48 subrequests, dentro do limite.
async function executarAtualizacaoPrincipal(env) {
  const resultados = {};

  try {
    resultados.anp = await comSaldoFonte(env, "anp", () => coletarANP(env));
  } catch (erro) {
    resultados.anp = { ok: false, erro: erro.message };
  }

  try {
    resultados.petrobras = await comSaldoFonte(env, "petrobras", () => coletarPetrobras(env));
  } catch (erro) {
    resultados.petrobras = { ok: false, erro: erro.message };
  }

  // MME saiu deste grupo em 2026-09-15: o filtro de relevância foi ampliado
  // nesta mesma rodada (ANP passou a aceitar ~2x mais itens), e ANP+
  // Petrobras+MME juntos passaram a estourar "Too many subrequests by
  // single Worker invocation" (confirmado em produção: as 5 notícias do
  // MME falharam com esse erro exato na primeira execução pós-deploy).
  // MME foi realocado pro Grupo B (executarAtualizacaoNovasFontes), que
  // tinha folga de sobra. Nenhum horário de cron mudou — só qual grupo
  // processa qual fonte.

  return {
    ok: true,
    sistema: "OWNews Automation",
    resultados,
    funil: resumirFunilResultados(resultados)
  };
}

// Grupo C: IBAMA sozinho — invocação isolada, própria (só ela, sem A/B
// junto), pra não arriscar o orçamento de subrequests já testado dos
// grupos A/B (histórico real de "Too many subrequests by single Worker
// invocation" ao combinar fontes — ver comentário no Grupo A). IBAMA já
// tinha parser testado e correto (endpoint /run-ibama), só nunca tinha
// sido ligado a nenhum agendamento automático. Roda só na varredura
// horária do EditorialPoller (2026-09-18, Missão Mestre — aumento de
// captura), nunca nos crons fixos "50 ...49 20,22 * * *"/"20 ...
// * * *", que continuam intocados.
async function executarAtualizacaoTerceiraFonte(env) {
  const resultados = {};
  // 09/11/2026: ordem fixa deixava a 6ª fonte (Eixos) sem orçamento quase sempre (99 adiamentos em
  // 7 dias, 0 publicações). Rodízio: a cada meia hora outra fonte começa — todas têm a vez de ir primeiro.
  const fontes = [
    ["ibama", () => coletarIBAMA(env)], ["petronoticias", () => coletarPetroNoticias(env)],
    ["agencia_brasil", () => coletarAgenciaBrasilEconomia(env)], ["sindipetro_nf", () => coletarSindipetroNF(env)],
    ["fup", () => coletarFUP(env)], ["eixos", () => coletarEixos(env)], ["noticias_macae", () => coletarNoticiasMacae(env)]
  ];
  const ini = Math.floor(Date.now() / 1800000) % fontes.length;
  for (const [nome, coletar] of fontes.slice(ini).concat(fontes.slice(0, ini))) {
    try {
      resultados[nome] = await comSaldoFonte(env, nome, coletar);
    } catch (erro) {
      resultados[nome] = { ok: false, erro: erro.message };
    }
  }

  return {
    ok: true,
    sistema: "OWNews Automation (terceira fonte)",
    resultados,
    funil: resumirFunilResultados(resultados)
  };
}

// Grupo D: fontes internacionais (Transocean, SBM Offshore) — invocação
// própria, isolada das fontes BR (2026-09-19, Source Registry). Testadas
// isoladamente via /run-transocean e /run-sbm-offshore antes de entrar
// aqui. Mesmo padrão de orçamento de subrequests dos outros grupos: só 2
// fontes, bem abaixo de qualquer limite já visto nos grupos A/B.
async function executarAtualizacaoInternacional(env) {
  const resultados = {};

  try {
    resultados.transocean = await comSaldoFonte(env, "transocean", () => coletarTransocean(env));
  } catch (erro) {
    resultados.transocean = { ok: false, erro: erro.message };
  }

  try {
    resultados.sbm_offshore = await comSaldoFonte(env, "sbm_offshore", () => coletarSBMOffshore(env));
  } catch (erro) {
    resultados.sbm_offshore = { ok: false, erro: erro.message };
  }

  // Offshore Energy (2026-09-27, expansão do Source Registry): testada
  // isolada via /run-offshore-energy antes de entrar aqui. Fica no Grupo
  // D porque Transocean/SBM são de volume quase nulo (0 itens em 48h na
  // auditoria) — sobra orçamento de subrequests. Marine Technology News,
  // a outra fonte nova de volume alto, foi deliberadamente pro Grupo E
  // pra não juntar 2 fontes de 10 itens na mesma invocação.
  try {
    resultados.offshore_energy = await comSaldoFonte(env, "offshore_energy", () => coletarOffshoreEnergy(env));
  } catch (erro) {
    resultados.offshore_energy = { ok: false, erro: erro.message };
  }
  try {
    resultados.oe_digital = await comSaldoFonte(env, "oe_digital", () => coletarOEDigital(env));
  } catch (erro) {
    resultados.oe_digital = { ok: false, erro: erro.message };
  }
  try {
    resultados.world_oil = await comSaldoFonte(env, "world_oil", () => coletarWorldOil(env));
  } catch (erro) {
    resultados.world_oil = { ok: false, erro: erro.message };
  }

  return {
    ok: true,
    sistema: "OWNews Automation (internacional)",
    resultados,
    funil: resumirFunilResultados(resultados)
  };
}

/* Grupo E: imprensa especializada (2026-09-27, expansão do Source
   Registry) — Portos e Navios + MegaWhat + Marine Technology News.
   Grupo NOVO em vez de entrar no Grupo C porque C já roda 7 fontes numa
   única invocação, e a lição documentada do incidente de subrequests
   (Grupo B, 2026-09-17) é justamente não empilhar fonte em grupo cheio:
   quando o orçamento estoura, as ÚLTIMAS fontes da lista são descartadas
   em silêncio. Distribuição pensada pelo VOLUME real medido no teste
   isolado, não pelo idioma/país: cada grupo novo fica com no máximo 2
   fontes de 10 itens (Portos e Navios + Marine Tech aqui; Offshore
   Energy sozinha no D, onde Transocean/SBM rendem ~0). MegaWhat rende
   ~0 e não pesa. Custo da decisão: a rotação horária passa de 4 pra 5
   turnos (cada grupo a cada ~5h em vez de ~4h) — compensado pelos 2
   crons fixos (A/B a cada ~3h) e pelo stale guard do Grupo A. */
async function executarAtualizacaoImprensaEspecializada(env) {
  const resultados = {};

  try {
    resultados.portos_navios = await comSaldoFonte(env, "portos_navios", () => coletarPortosENavios(env));
  } catch (erro) {
    resultados.portos_navios = { ok: false, erro: erro.message };
  }

  try {
    resultados.megawhat = await comSaldoFonte(env, "megawhat", () => coletarMegaWhat(env));
  } catch (erro) {
    resultados.megawhat = { ok: false, erro: erro.message };
  }

  try {
    resultados.marine_tech_news = await comSaldoFonte(env, "marine_tech_news", () => coletarMarineTechnologyNews(env));
  } catch (erro) {
    resultados.marine_tech_news = { ok: false, erro: erro.message };
  }

  return {
    ok: true,
    sistema: "OWNews Automation (imprensa especializada)",
    resultados,
    funil: resumirFunilResultados(resultados)
  };
}

// Grupo B: PPSA + EPE + MME + Marinha + ANTAQ — invocação própria, com
// orçamento de subrequests independente do Grupo A. ~34 subrequests antes
// de Marinha/ANTAQ entrarem.
//
// Marinha e ANTAQ ativadas em produção em 2026-09-17 (auditoria do
// pipeline P0): coletores já testados, mas ficavam de fora de qualquer
// grupo automático — o motivo real era um bug de parser não descoberto
// (Marinha: href com prefixo "/index.php/" não previsto no regex,
// zerando "segurança da navegação" silenciosamente) e um filtro de
// relevância frouxo demais na ANTAQ (aceitava qualquer nota com "porto"/
// "concessão", inclusive puro rito de audiência/consulta pública — ver
// PALAVRAS_EXCLUSAO_RUIDO_INSTITUCIONAL e PALAVRAS_REGULATORIAS_GENERICAS).
// Ambos corrigidos nesta mesma rodada antes de ativar. IBAMA continua
// FORA por enquanto — sem bug conhecido, só ainda sem decisão/teste de
// orçamento de subrequests combinado (ver /run-ibama para teste manual).
async function executarAtualizacaoNovasFontes(env) {
  const resultados = {};

  try {
    resultados.ppsa = await comSaldoFonte(env, "ppsa", () => coletarPPSA(env));
  } catch (erro) {
    resultados.ppsa = { ok: false, erro: erro.message };
  }

  try {
    resultados.epe = await comSaldoFonte(env, "epe", () => coletarEPE(env));
  } catch (erro) {
    resultados.epe = { ok: false, erro: erro.message };
  }

  // MME entrou neste grupo em 2026-09-15, realocado do Grupo A (ver
  // comentário em executarAtualizacaoPrincipal) por causa do limite de
  // subrequests por invocação — este grupo tinha folga de sobra.
  try {
    resultados.mme = await comSaldoFonte(env, "mme", () => coletarMME(env));
  } catch (erro) {
    resultados.mme = { ok: false, erro: erro.message };
  }

  try {
    resultados.marinha = await comSaldoFonte(env, "marinha", () => coletarMarinha(env));
  } catch (erro) {
    resultados.marinha = { ok: false, erro: erro.message };
  }

  try {
    resultados.antaq = await comSaldoFonte(env, "antaq", () => coletarANTAQ(env));
  } catch (erro) {
    resultados.antaq = { ok: false, erro: erro.message };
  }

  return {
    ok: true,
    sistema: "OWNews Automation (novas fontes)",
    resultados,
    funil: resumirFunilResultados(resultados)
  };
}

/* =========================
   ANP
========================= */

async function coletarANP(env) {
  validarAmbiente(env);

  const html = await baixarPagina(ANP_URL);

  const brutos = extrairLinksANP(html);
  const noticias = brutos
    .filter(item => noticiaRelevante(item.title))
    .slice(0, 5);

  return processarNoticiasComDedupe(env, "ANP", noticias, { brutos: brutos.length, formato: brutos.formatoFeed });
}

function extrairLinksANP(html) {
  const encontrados = [];

  const regex =
    /<a[^>]+href=["']([^"']*\/noticias-comunicados\/[^"'#?]+)["'][^>]*>([\s\S]*?)<\/a>/gi;

  let match;

  while ((match = regex.exec(html)) !== null) {
    let href = match[1];
    const title = limparTexto(match[2]);

    if (!title || title.length < 15) continue;

    if (href.startsWith("/")) {
      href = "https://www.gov.br" + href;
    }

    if (!href.startsWith("https://www.gov.br/anp/")) continue;

    adicionarUnico(encontrados, {
      title,
      url: href,
      source: "ANP"
    });
  }

  return encontrados;
}
/* =========================
   MME
========================= */

async function coletarMME(env) {
  validarAmbiente(env);

  const html = await baixarPagina(MME_URL);

  const brutos = extrairLinksMME(html);
  const noticias = brutos
    .filter(item => noticiaRelevante(item.title))
    .slice(0, 10);

  return processarNoticiasComDedupe(env, "MME", noticias, { brutos: brutos.length, formato: brutos.formatoFeed });
}

function extrairLinksMME(html) {
  const encontrados = [];

  const regex =
    /<a[^>]+href=["']([^"']*\/mme\/pt-br\/assuntos\/noticias\/[^"'#?]+)["'][^>]*>([\s\S]*?)<\/a>/gi;

  let match;

  while ((match = regex.exec(html)) !== null) {
    let href = match[1];
    const title = limparTexto(match[2]);

    if (!title || title.length < 15) continue;

    if (href.startsWith("/")) {
      href = "https://www.gov.br" + href;
    }

    if (!href.startsWith("https://www.gov.br/mme/")) continue;

    adicionarUnico(encontrados, {
      title,
      url: href,
      source: "MME"
    });
  }

  return encontrados;
}

/* =========================================================================
   FONTES NOVAS (preparadas localmente — não deployadas)
========================================================================= */

/* ---------- PPSA (API REST do WordPress — mais confiável que regex) ---------- */

async function coletarPPSA(env) {
  validarAmbiente(env);

  const resposta = await fetch(PPSA_API_URL, {
    headers: { "User-Agent": "OWNews/1.0 - OffshoreWorks news collector" }
  });

  if (!resposta.ok) {
    throw new Error(`PPSA API respondeu HTTP ${resposta.status}`);
  }

  const posts = await resposta.json();

  const brutos = posts.map((p) => ({
    title: limparTexto(p.title && p.title.rendered ? p.title.rendered : ""),
    url: p.link,
    source: "PPSA",
    publishedAt: p.date ? `${p.date}-03:00` : null
  }));
  const noticias = brutos
    .filter((item) => item.title && item.url && noticiaRelevante(item.title))
    .slice(0, 5);

  return processarNoticiasComDedupe(env, "PPSA", noticias, { brutos: brutos.length, formato: brutos.formatoFeed });
}

/* ---------- EPE ---------- */

async function coletarEPE(env) {
  validarAmbiente(env);

  const html = await baixarPagina(EPE_URL);

  const brutos = extrairLinksEPE(html);
  const noticias = brutos
    .filter((item) => noticiaRelevante(item.title))
    .slice(0, 5);

  return processarNoticiasComDedupe(env, "EPE", noticias, { brutos: brutos.length, formato: brutos.formatoFeed });
}

/* Data da EPE (corrigido em 2026-09-27, auditoria do funil): a PÁGINA DA
   MATÉRIA da EPE não tem nenhum metadado de data — nem
   article:published_time, nem JSON-LD, nem <time datetime>, nem o padrão
   "Publicado em" do Plone/gov.br (verificado ao vivo no HTML real). Por
   isso extrairData() devolvia null e TODA matéria da EPE morria em
   "ERRO_DATA: fonte sem data editorial verificável" — 2 matérias
   relevantes perdidas por ciclo, incluindo "EPE e Norwegian Offshore
   Directorate realizam intercâmbio técnico" e a cobertura da ROG.e.
   A data real existe só na LISTAGEM, num <span class="date"> logo depois
   do </a> de cada item. Extraída aqui e passada como item.publishedAt —
   o pipeline já prefere detalhes.publishedAt e só cai neste valor quando
   a página não tem nada (exatamente o caso da EPE).

   ATENÇÃO (motivo de NÃO ler a data da página da matéria): o HTML do
   artigo contém <span class="date"> de OUTRAS matérias, numa lista
   lateral — ler dali daria a data errada, silenciosamente. */
function dataListagemEPEParaISO(ddmmaaaa) {
  const [dia, mes, ano] = String(ddmmaaaa || "").split("/");
  if (!dia || !mes || !ano) return null;
  // A EPE publica só DD/MM/AAAA, sem hora e sem fuso. Convenção do
  // projeto pra fonte BR sem fuso explícito: -03:00 (mesma já usada em
  // PPSA e no parser do Plone). 00:00 de propósito: qualquer hora
  // fabricada seria invenção, e um horário comercial arbitrário poderia
  // cair no FUTURO quando a coleta roda de manhã — data futura é
  // descartada pelas janelas de recência (h >= 0), o que reintroduziria
  // a perda que esta correção existe pra resolver.
  const instante = new Date(`${ano}-${mes}-${dia}T00:00:00-03:00`).getTime();
  if (!Number.isFinite(instante)) return null;
  if (instante > Date.now() + 3600000) return null; // nunca aceita data futura
  if (instante < Date.UTC(2000, 0, 1)) return null;
  return new Date(instante).toISOString();
}

function extrairLinksEPE(html) {
  const encontrados = [];

  // Estrutura observada: <a href="/pt/imprensa/noticias/slug"><h2 ...>Título</h2></a>
  const regex =
    /<a[^>]+href="(\/pt\/imprensa\/noticias\/[^"]+)"[^>]*>\s*<h2[^>]*>([\s\S]*?)<\/h2>/gi;

  let match;

  while ((match = regex.exec(html)) !== null) {
    const caminho = match[1];
    const slug = caminho.split("/").pop();

    // "area-9", "area-4" etc. são filtros de categoria da barra lateral, não matérias.
    if (/^area-\d+$/i.test(slug)) continue;

    const title = limparTexto(match[2]);
    if (!title || title.length < 15) continue;

    // Data do PRÓPRIO item: só no trecho logo após o </a> deste link
    // (janela curta de propósito — evita capturar a data do item
    // seguinte se este vier sem data).
    const depois = html.slice(match.index + match[0].length, match.index + match[0].length + 300);
    const dataMatch = depois.match(/class=["']date["'][^>]*>\s*(\d{2}\/\d{2}\/\d{4})/i);
    const publishedAt = dataMatch ? dataListagemEPEParaISO(dataMatch[1]) : null;

    adicionarUnico(encontrados, {
      title,
      url: "https://www.epe.gov.br" + caminho,
      source: "EPE",
      publishedAt
    });
  }

  return encontrados;
}

/* ---------- Marinha do Brasil (só 3 categorias, filtro MUITO restrito) ---------- */

const PALAVRAS_MARINHA_RESTRITO = [
  "offshore", "plataforma", "fpso", "petróleo", "petroleo", "gás natural", "gas natural",
  "sonda", "perfuração", "perfuracao", "subsea", "apoio marítimo", "apoio maritimo",
  "pré-sal", "pre-sal", "margem equatorial", "navio-plataforma",
  "bacia de campos", "bacia de santos", "embarcação de apoio", "embarcacao de apoio"
];

function relevanteMarinha(titulo) {
  const t = titulo.toLowerCase();
  return PALAVRAS_MARINHA_RESTRITO.some((p) => t.includes(p));
}

async function coletarMarinha(env) {
  validarAmbiente(env);

  let todasNoticias = [];

  for (const categoria of MARINHA_CATEGORIAS) {
    try {
      const html = await baixarPagina(`https://www.agencia.marinha.mil.br/${categoria}`);
      todasNoticias = todasNoticias.concat(extrairLinksMarinha(html, categoria));
    } catch (erro) {
      // categoria indisponível nesta rodada — segue para as outras, não interrompe o coletor inteiro.
    }
  }

  const noticias = todasNoticias
    .filter((item) => relevanteMarinha(item.title))
    .slice(0, 5);

  return processarNoticiasComDedupe(env, "Marinha do Brasil", noticias, { brutos: todasNoticias.length });
}

function extrairLinksMarinha(html, categoria) {
  const encontrados = [];

  // BUG encontrado e corrigido em 2026-09-15: cada card tem DOIS <a> com o
  // mesmo href — um envolvendo só a <img> (sem texto), outro com o título
  // de verdade dentro de <h4 class="card-title">. O regex antigo pegava o
  // primeiro <a> (o da imagem) e capturava HTML solto (divs/spans
  // seguintes) como se fosse o título, nunca o título real. Confirmado
  // contra a página ao vivo: o padrão estável é h4.card-title > a.
  //
  // SEGUNDO BUG encontrado em 2026-09-17 (auditoria do pipeline P0): a
  // categoria "seguranca-da-navegacao" serve o link com prefixo
  // "/index.php/<categoria>/..." (confirmado contra HTML ao vivo), mas
  // "apoio-acoes-do-estado" NÃO tem esse prefixo — o regex exigia o
  // prefixo ausente e zerava essa categoria silenciosamente (parecia
  // "sem novidade", na real era parser quebrado). Prefixo agora opcional.
  const regex = new RegExp(
    `<h4 class="card-title"><a href="((?:/index\\.php)?/${categoria}/[^"]+)"[^>]*>([\\s\\S]{0,250}?)<\\/a><\\/h4>`,
    "gi"
  );

  let match;

  while ((match = regex.exec(html)) !== null) {
    const title = limparTexto(match[2]);
    if (!title || title.length < 20) continue;

    adicionarUnico(encontrados, {
      title,
      url: "https://www.agencia.marinha.mil.br" + match[1],
      source: "Marinha do Brasil"
    });
  }

  return encontrados;
}

/* ---------- IBAMA (mesmo template gov.br do ANP/MME) ---------- */

async function coletarIBAMA(env) {
  validarAmbiente(env);

  const html = await baixarPagina(IBAMA_URL_BASE + new Date().getFullYear());

  const noticias = extrairLinksIBAMA(html)
    .filter((item) => noticiaRelevante(item.title))
    .slice(0, 10);

  return processarNoticiasComDedupe(env, "IBAMA", noticias);
}

function extrairLinksIBAMA(html) {
  const encontrados = [];

  const regex =
    /<a[^>]+href=["']([^"']*\/ibama\/pt-br\/assuntos\/noticias\/[^"'#?]+)["'][^>]*>([\s\S]*?)<\/a>/gi;

  let match;

  while ((match = regex.exec(html)) !== null) {
    let href = match[1];
    const title = limparTexto(match[2]);

    if (!title || title.length < 15) continue;

    if (href.startsWith("/")) {
      href = "https://www.gov.br" + href;
    }

    if (!href.startsWith("https://www.gov.br/ibama/")) continue;

    adicionarUnico(encontrados, {
      title,
      url: href,
      source: "IBAMA"
    });
  }

  return encontrados;
}

/* ---------- ANTAQ (mesmo template gov.br do ANP/MME/IBAMA) ----------
   Ativada no Grupo B em 2026-09-17, depois de corrigir o filtro de
   relevância (ver PALAVRAS_EXCLUSAO_RUIDO_INSTITUCIONAL) — antes disso,
   qualquer nota citando "porto" ou "concessão" passava, incluindo puro
   rito de audiência/consulta pública. */
async function coletarANTAQ(env) {
  validarAmbiente(env);

  const brutos = extrairItensANTAQApi(await baixarPagina(ANTAQ_API_URL));
  const noticias = brutos
    .filter((item) => noticiaRelevante(item.title))
    .slice(0, 10);

  return processarNoticiasComDedupe(env, "ANTAQ", noticias, { brutos: brutos.length, formato: brutos.formatoFeed });
}

/* 21/11/2026: a ANTAQ migrou para o novo gov.br (Volto/React) — a página de notícias virou um app sem links no
   HTML e o coletor achava 0 itens desde então (perdeu, p.ex., a consulta sobre afretamento no apoio marítimo).
   Lista e texto vêm da API pública do próprio portal (++api++), a mesma que a página usa. */
const ANTAQ_API_URL = "https://www.gov.br/antaq/++api++/pt-br/central-de-conteudos/noticias/@search?portal_type=News%20Item&sort_on=effective&sort_order=descending&b_size=15&metadata_fields=effective";
function extrairItensANTAQApi(json) {
  let d; try { d = JSON.parse(json); } catch { return []; }
  return (d && Array.isArray(d.items) ? d.items : [])
    .filter((i) => i && /^https:\/\/www\.gov\.br\/antaq\//.test(i['@id'] || '') && i.title)
    .map((i) => ({ title: limparTexto(i.title), url: i['@id'], source: "ANTAQ", publishedAt: i.effective || null }));
}
// Página gov.br em Volto: o corpo vem em blocos "html" da API (++api++); o HTML servido só tem o resumo.
async function conteudoGovBrVolto(url) {
  if (!/^https:\/\/www\.gov\.br\/[^/]+\//.test(url || '')) return null;
  try {
    const d = JSON.parse(await baixarPagina(url.replace(/^(https:\/\/www\.gov\.br\/[^/]+\/)/, '$1++api++/')));
    const ordem = (d.blocks_layout && d.blocks_layout.items) || Object.keys(d.blocks || {});
    const html = ordem.map((id) => (d.blocks[id] && d.blocks[id]['@type'] === 'html' && d.blocks[id].html) || '').join('\n');
    const texto = paragrafosMateria(html, true).split('\n\n').filter((p) => !/Assessoria de Comunica/i.test(p)).join('\n\n');
    return texto.length >= 300 ? texto : null;
  } catch { return null; }
}

/* ---------- PetroNotícias (RSS público, imprensa setorial PT-BR) ----------
   Adicionada em 2026-09-18 (Missão Mestre, seção "aumentar radicalmente a
   captura de notícias" — fontes regionais/setoriais). Feed público
   (petronoticias.com.br/feed/), conteúdo já em português (sem lacuna de
   tradução), publicação frequente (~1 matéria/hora) e cobertura direta de
   movimentação de embarcações/FPSO/contratos que os canais oficiais não
   noticiam com a mesma velocidade. A página do artigo não tem meta de data
   nem <article> limpo (site cheio de banners publicitários), então a DATA
   EDITORIAL vem do <pubDate> do próprio RSS (item.publishedAt), não da
   página — e o filtro de imagem (extrairImagemPrincipal, mais acima) foi
   endurecido nesta mesma rodada pra nunca aceitar banner/publicidade como
   foto de capa (o site tem vários). */
const PETRONOTICIAS_FEED_URL = "https://petronoticias.com.br/feed/";

async function coletarPetroNoticias(env) {
  validarAmbiente(env);

  const xml = await baixarPagina(PETRONOTICIAS_FEED_URL);
  const brutos = extrairItensRSSPetroNoticias(xml);
  const noticias = brutos
    .filter((item) => noticiaRelevante(item.title))
    .slice(0, 10);

  return processarNoticiasComDedupe(env, "PetroNotícias", noticias, { brutos: brutos.length, formato: brutos.formatoFeed });
}

/* ---------- Transocean (RSS oficial, IR — drilling, fonte primária) ----------
   Verificada em 2026-09-19 (Missão Growth Engine, P1 — Source Registry):
   feed real confirmado (10 itens, contratos/resultados/fleet status
   reports), plataforma de IR (investor.deepwater.com), sem bloqueio de
   bot. Idioma inglês — ver noticiaRelevanteInternacionalEn() e o
   comentário lá sobre por que o filtro é diferente das fontes BR. */
const TRANSOCEAN_FEED_URL = "https://investor.deepwater.com/rss/news-releases.xml";

async function coletarTransocean(env) {
  validarAmbiente(env);

  const xml = await baixarPagina(TRANSOCEAN_FEED_URL);
  const brutos = extrairItensRSSGenerico(xml, "Transocean");
  const noticias = brutos
    .filter((item) => noticiaRelevanteInternacionalEn(item.title))
    .slice(0, 10);

  return processarNoticiasComDedupe(env, "Transocean", noticias, { brutos: brutos.length, formato: brutos.formatoFeed });
}

/* ---------- SBM Offshore (RSS oficial, newsroom — FPSO, fonte primária) ----------
   Verificada em 2026-09-19: feed WordPress padrão do site principal
   (não o feed de comentários da página /investors/press-releases/, que
   retorna 0 itens — usar sempre o feed raiz do domínio). Conteúdo real
   confirmado: contratos de FPSO, resultados, operações em Guyana/
   Suriname — exatamente os países-prioridade da missão. */
const SBM_OFFSHORE_FEED_URL = "https://www.sbmoffshore.com/feed/";

async function coletarSBMOffshore(env) {
  validarAmbiente(env);

  const xml = await baixarPagina(SBM_OFFSHORE_FEED_URL);
  const brutos = extrairItensRSSGenerico(xml, "SBM Offshore");
  const noticias = brutos
    .filter((item) => noticiaRelevanteInternacionalEn(item.title))
    .slice(0, 10);

  return processarNoticiasComDedupe(env, "SBM Offshore", noticias, { brutos: brutos.length, formato: brutos.formatoFeed });
}

/* ---------- Agência Brasil / Economia (RSS oficial, EBC — cobertura
   cruzada de Petrobras/energia) ----------
   Descoberta e verificada em 2026-09-19 investigando o caso Starnav
   Elektra: a Agência Brasil (EBC, empresa pública de comunicação,
   mesmo grupo da Agência Gov que originalmente noticiou o caso)
   também cobriu a mesma notícia de forma independente
   ("Petrobras batiza primeiro navio a navegar com tripulação 100%
   feminina"). RSS real confirmado (rss.ebc.com.br → feed de Economia),
   mistura notícia de energia com economia geral (Pix, PIB, indicadores)
   — o noticiaRelevante() já filtra isso, mesmo padrão de qualquer outra
   fonte ampla. Valor real: fonte de BACKUP pra cobertura Petrobras/
   energia — reduz dependência única do parser de agencia.petrobras.com.br. */
const AGENCIA_BRASIL_ECONOMIA_FEED_URL = "https://agenciabrasil.ebc.com.br/rss/economia/feed.xml";

async function coletarAgenciaBrasilEconomia(env) {
  validarAmbiente(env);

  const xml = await baixarPagina(AGENCIA_BRASIL_ECONOMIA_FEED_URL);
  const brutos = extrairItensRSSGenerico(xml, "Agência Brasil");
  const noticias = brutos
    .filter((item) => noticiaRelevante(item.title))
    .slice(0, 10);

  return processarNoticiasComDedupe(env, "Agência Brasil", noticias, { brutos: brutos.length, formato: brutos.formatoFeed });
}

/* ---------- Sindipetro NF / FUP (RSS oficial — sindical, fonte primária) ----------
   Adicionadas em 2026-09-19 (Missão Contínua — gap explícito da missão:
   "greve/sindicato/Bacia de Campos/Macaé" nunca tinha fonte dedicada, só
   vocabulário no relevance filter). Sindipetro NF é o sindicato dos
   petroleiros do Norte Fluminense (sede em Macaé, cobre a Bacia de
   Campos — a maior categoria de petroleiros da América Latina); FUP é a
   federação nacional que o representa. Verificado ao vivo: RSS real,
   WordPress padrão, atualizado no mesmo dia (2026-09-19), contendo o
   próprio caso de regressão da missão ("Sindipetro-NF manifesta
   solidariedade aos trabalhadores em greve na Bacia de Campos",
   18/09/2026) — confirma que esta é exatamente a fonte que faltava.

   Testado por EXCLUSÃO na primeira versão (aceitar tudo, bloquear só
   ruído óbvio) e corrigido ao vivo ainda na fase de teste isolado: um
   site sindical publica muito conteúdo real mas NADA a ver com o público
   do OWNews — eleição interna de diretoria, nota de falecimento, post
   político nacional ("CUT se soma a Lula e defende transparência"), e
   até uma oficina de artesanato ("Oficina de decoupage em vidro começa em
   Campos"). Trocado para ALLOW-LIST de vocabulário de ação sindical-
   -trabalhista real (greve/assembleia/ACT/negociação coletiva/etc.) OU
   núcleo offshore — cobre "Trabalhadores da Champion Technologies tem
   assembleia dia 23" (prestadora real de serviço de poço, zero termo de
   petróleo, mas "assembleia" garante que é ação trabalhista de verdade)
   sem deixar passar conteúdo de vida institucional do sindicato que não
   é notícia de setor pra ninguém fora da própria categoria. */
const PALAVRAS_ACAO_SINDICAL_PETROLEIRA = [
  "greve", "assembleia", "assembléia", "mobilização", "mobilizacao",
  "paralisação", "paralisacao", "negociação coletiva", "negociacao coletiva",
  "acordo coletivo", "act", "convenção coletiva", "convencao coletiva",
  "dissídio", "dissidio", "pdv", "pdi", "demissão em massa", "demissao em massa",
  "categoria petroleira", "reintegração", "reintegracao", "campanha salarial",
  "data-base", "data base", "rescisão", "rescisao", "contraproposta",
  "termo aditivo"
];

// Achado ao vivo em 2026-09-19, ainda testando esta mesma integração:
// "campo"/"campos" é homógrafo real pra ESTA fonte especificamente —
// Sindipetro NF é sediado em Campos dos Goytacazes (RJ) e frequentemente
// menciona "Campos" como a CIDADE (vida institucional/social do
// sindicato), não como campo petrolífero ("Oficina de decoupage em vidro
// começa em Campos e ainda tem vagas" passou só por isso, plural incluído
// pela tolerância de plural do bateComBordaDePalavraColeta). "bacia",
// "poço", "plataforma", "fpso" etc. continuam sem ambiguidade nenhuma —
// só "campo"/"campos" precisa ficar de fora do núcleo aqui. Filtro
// calculado dentro da função (não como const de topo) porque
// PALAVRAS_NUCLEO_OFFSHORE só é declarada mais abaixo no arquivo.
function noticiaRelevanteSindicalPetroleiro(titulo) {
  const t = titulo.toLowerCase();
  const nucleoSemCampoAmbiguo = PALAVRAS_NUCLEO_OFFSHORE.filter((p) => p !== "campo");
  if (nucleoSemCampoAmbiguo.some((p) => bateComBordaDePalavraColeta(t, p))) return true;
  return PALAVRAS_ACAO_SINDICAL_PETROLEIRA.some((p) => bateComBordaDePalavraColeta(t, p));
}

const SINDIPETRO_NF_FEED_URL = "https://sindipetronf.org.br/feed/";

async function coletarSindipetroNF(env) {
  validarAmbiente(env);

  const xml = await baixarPagina(SINDIPETRO_NF_FEED_URL);
  const brutos = extrairItensRSSGenerico(xml, "Sindipetro NF");
  const noticias = brutos
    .filter((item) => noticiaRelevanteSindicalPetroleiro(item.title))
    .slice(0, 10);

  return processarNoticiasComDedupe(env, "Sindipetro NF", noticias, { brutos: brutos.length, formato: brutos.formatoFeed });
}

const FUP_FEED_URL = "https://fup.org.br/feed/";

async function coletarFUP(env) {
  validarAmbiente(env);

  const xml = await baixarPagina(FUP_FEED_URL);
  const brutos = extrairItensRSSGenerico(xml, "FUP");
  const noticias = brutos
    .filter((item) => noticiaRelevanteSindicalPetroleiro(item.title))
    .slice(0, 10);

  return processarNoticiasComDedupe(env, "FUP", noticias, { brutos: brutos.length, formato: brutos.formatoFeed });
}

/* ---------- Eixos (RSS oficial — imprensa especializada em energia, fonte
   secundária) ----------
   Verificada em 2026-09-19 (Missão Contínua — correção de regressão de
   Discovery insuficiente): RSS real, WordPress padrão, 20 itens recentes
   confirmados manualmente, incluindo 2 publicados no próprio dia
   (09h/12h UTC) — cobertura de mercado (Brent/WTI), regulação (MPF/Foz
   do Amazonas, PPSA, Redata) e Petrobras. Testado contra noticiaRelevante
   já existente: 12/20 títulos passam corretamente, os 8 excluídos são
   genuinamente fora de escopo (mineração/eleições/carvão Índia/mobilidade
   elétrica) — nenhum ajuste de filtro necessário, mesmo filtro geral já
   usado por PetroNotícias/Agência Brasil. */
const EIXOS_FEED_URL = "https://eixos.com.br/feed/";

async function coletarEixos(env) {
  validarAmbiente(env);

  const xml = await baixarPagina(EIXOS_FEED_URL);
  const brutos = extrairItensRSSGenerico(xml, "Eixos");
  const noticias = brutos
    .filter((item) => noticiaRelevante(item.title))
    .slice(0, 10);

  return processarNoticiasComDedupe(env, "Eixos", noticias, { brutos: brutos.length, formato: brutos.formatoFeed });
}

/* ---------- Notícias Macaé (RSS oficial — imprensa local, fonte
   secundária) ----------
   Verificada em 2026-09-20 (Missão Contínua — gap regional/Bacia de
   Campos que a missão pediu repetidamente): jornal local de Macaé,
   cobertura geral da cidade (política, segurança, esporte, saúde — a
   maioria NADA a ver com offshore). RSS real confirmado, 20 itens
   testados manualmente contra noticiaRelevante(): 1/20 passa, e é
   exatamente o tipo de furo hiperlocal que fontes nacionais nunca
   pegariam — "Greve começa em Macaé e sindicato cita paralisação em 20
   plataformas da Bacia de Campos" (18/09/2026), o equivalente real do
   caso de regressão "greve-like" da missão. Baixa precisão bruta (95%
   de ruído) é esperada e aceitável aqui — o filtro geral já faz o
   trabalho de separar o que interessa, sem precisar de lista de
   exclusão dedicada (diferente de Sindipetro NF, que é 100%
   especializado e por isso usa allow-list de ação sindical). */
const NOTICIAS_MACAE_FEED_URL = "https://www.noticiasmacae.com/feed";

/* ---------- Expansão do Source Registry (2026-09-27) ----------
   4 fontes novas, cada uma verificada individualmente ao vivo antes de
   entrar aqui (curl real + inspeção de itens/datas/conteúdo), mesmo
   processo documentado em docs/SOURCE-REGISTRY.md. As demais candidatas
   da lista pendente foram testadas e REJEITADAS por bloqueio técnico
   real (403/404/feed placeholder/conteúdo fora de escopo) — registro
   completo em SOURCE-REGISTRY.md, nenhuma "burlada".

   Portos e Navios: imprensa especializada BR (Joomla, feed com 200
   itens), a de maior valor editorial das 4 — cobre pré-sal, operadoras,
   apoio marítimo, estaleiro e portos em português. Amostra real da
   verificação: "Busca por novos poços é vital para conter declínio do
   pré-sal, diz Magda", "OceanPact assina acordo para expansão de base
   no Açu". Usa noticiaRelevante() padrão (feed também traz muita pauta
   portuária/logística pura, que o filtro já separa).

   29/12/2026: o site migrou de Joomla para WordPress (~12/12). O endereço
   antigo (?format=feed&type=rss) passou a devolver a página HTML com
   HTTP 200, e a coleta ficou 17 dias com 0 itens, sem erro. Novo endereço:
   o feed de categoria "Notícias" que o próprio site anuncia no
   <link rel="alternate" type="application/rss+xml">. robots.txt:
   "User-agent: * / Allow: /", Content-Signal search=yes, ai-train=no,
   use=reference (não treinamos modelo; cada matéria cita e linka a fonte). */
const PORTOS_NAVIOS_FEED_URL = "https://www.portosenavios.com.br/noticias/indice-de-noticias-do-dia/feed";

async function coletarPortosENavios(env) {
  validarAmbiente(env);

  const xml = await baixarPagina(PORTOS_NAVIOS_FEED_URL);
  const brutos = extrairItensRSSGenerico(xml, "Portos e Navios");
  const noticias = brutos
    .filter((item) => noticiaRelevante(item.title))
    .slice(0, 10);

  return processarNoticiasComDedupe(env, "Portos e Navios", noticias, { brutos: brutos.length, formato: brutos.formatoFeed });
}

/* MegaWhat: imprensa de energia BR (UOL). Pauta majoritariamente
   ELÉTRICA (Aneel, tarifa, MMGD) — entra como fonte de BACKUP pra
   Petrobras/gás natural, mesmo papel já cumprido pela Agência Brasil.
   Verificado ao vivo: ~1 em 6 manchetes é O&G ("Petrobras não é
   'bicho-papão' do mercado ao comprar gás de terceiros, diz Magda"); o
   noticiaRelevante() descarta o resto sem custo de subrequest (filtro é
   só título). Rendimento baixo por desenho — nunca vira portal de
   energia elétrica. */
const MEGAWHAT_FEED_URL = "https://megawhat.uol.com.br/feed/";

async function coletarMegaWhat(env) {
  validarAmbiente(env);

  const xml = await baixarPagina(MEGAWHAT_FEED_URL);
  const brutos = extrairItensRSSGenerico(xml, "MegaWhat");
  const noticias = brutos
    .filter((item) => noticiaRelevante(item.title))
    .slice(0, 10);

  return processarNoticiasComDedupe(env, "MegaWhat", noticias, { brutos: brutos.length, formato: brutos.formatoFeed });
}

/* Offshore Energy (offshore-energy.biz): imprensa internacional 100%
   dedicada a offshore (O&G + eólica offshore + subsea). Melhor fonte
   internacional das testadas — feed diário, amostra real: "North Sea
   appraisal ops up the oil & gas discoveries' projected size", "Omega
   Subsea to mobilize ROV systems", "Eni broadens its exploration
   horizons... offshore block". Usa noticiaRelevanteImprensaEn()
   (allow-list), não a exclusão curta das companhias. */
const OFFSHORE_ENERGY_FEED_URL = "https://www.offshore-energy.biz/feed/";

async function coletarOffshoreEnergy(env) {
  validarAmbiente(env);

  const xml = await baixarPagina(OFFSHORE_ENERGY_FEED_URL);
  const brutos = extrairItensRSSGenerico(xml, "Offshore Energy");
  const noticias = brutos
    .filter((item) => noticiaRelevanteImprensaEn(item.title))
    .slice(0, 10);

  return processarNoticiasComDedupe(env, "Offshore Energy", noticias, { brutos: brutos.length, formato: brutos.formatoFeed });
}

/* Marine Technology News: imprensa internacional de tecnologia marinha
   — subsea, ROV/AUV, survey. Cobre exatamente o vocabulário técnico que
   o público OWNews acompanha ("Omega Subsea to Deploy ROVs on NKT's
   Cable Laying Vessels", "New Subsea Equipment Provider AQO"), mas
   TAMBÉM publica pesquisa oceanográfica pura (larvas em lago africano)
   — por isso allow-list, nunca exclusão. */
const MARINE_TECH_NEWS_FEED_URL = "https://www.marinetechnologynews.com/rss/news";

async function coletarMarineTechnologyNews(env) {
  validarAmbiente(env);

  const xml = await baixarPagina(MARINE_TECH_NEWS_FEED_URL);
  const brutos = extrairItensRSSGenerico(xml, "Marine Technology News");
  const noticias = brutos
    .filter((item) => noticiaRelevanteImprensaEn(item.title))
    .slice(0, 10);

  return processarNoticiasComDedupe(env, "Marine Technology News", noticias, { brutos: brutos.length, formato: brutos.formatoFeed });
}

/* OE Digital (Offshore Engineer) e World Oil (09/12/2026): imprensa internacional especializada com RSS aberto, para
   cobrir a madrugada brasileira (a Home ficava ~20 h sem nada novo) e substituir a Offshore Energy, que responde 429
   desde 29/11. As duas também publicam negócio em terra nos EUA ("US$ 1,2 bi" passa no filtro de grande evento): antes
   da seleção normal, o título precisa ter ativo offshore, Brasil, empresa do setor offshore ou tema do trabalhador. */
const OE_DIGITAL_FEED_URL = "https://www.oedigital.com/rss";
const WORLD_OIL_FEED_URL = "https://www.worldoil.com/rss?feed=news";
const tituloOffshoreEn = (t) => SEL_BRASIL.test(t) || SEL_ATIVO_OG.test(t) || SEL_ATIVO_OG2.test(t) || SEL_EMPRESA_BR.test(t) || SEL_TRABALHADOR.test(t);
/* 09/12/2026: a página da OE Digital (e da Marine Technology News, mesmo grupo) marca a hora dos EUA como se fosse
   UTC ("09:11:31Z" para um item que o RSS dá como "14:11:31 Z"): a matéria entrava 5 h mais velha. Diferença de horas
   cheias, com os mesmos minutos e segundos, é rótulo de fuso errado — vale a data do RSS. Só quando o RSS tem hora
   própria (não a meia-noite/meio-dia sintéticos de quem só tem dia). */
function escolherDataEditorial(daPagina, doRss) {
  if (!daPagina || !doRss) return daPagina || doRss;
  const p = new Date(daPagina).getTime(), r = new Date(doRss).getTime();
  if (!Number.isFinite(p) || !Number.isFinite(r) || r % 3600000 === 0) return daPagina;
  const dif = Math.abs(r - p);
  return dif >= 3600000 && dif <= 14 * 3600000 && dif % 3600000 === 0 ? doRss : daPagina;
}
async function coletarOEDigital(env) {
  validarAmbiente(env);
  const brutos = extrairItensRSSGenerico(await baixarPagina(OE_DIGITAL_FEED_URL), "OE Digital");
  const noticias = brutos.filter((item) => tituloOffshoreEn(item.title)).slice(0, 10);
  return processarNoticiasComDedupe(env, "OE Digital", noticias, { brutos: brutos.length, formato: brutos.formatoFeed });
}
async function coletarWorldOil(env) {
  validarAmbiente(env);
  // O RSS da World Oil não traz pubDate: a data está na própria URL (/news/2026/12/9/...).
  const brutos = extrairItensRSSGenerico(await baixarPagina(WORLD_OIL_FEED_URL), "World Oil").map((item) => {
    const m = !item.publishedAt && String(item.url || '').match(/\/news\/(\d{4})\/(\d{1,2})\/(\d{1,2})\//);
    return m ? Object.assign({}, item, { publishedAt: `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}T12:00:00Z` }) : item;
  });
  const noticias = brutos.filter((item) => tituloOffshoreEn(item.title)).slice(0, 10);
  return processarNoticiasComDedupe(env, "World Oil", noticias, { brutos: brutos.length, formato: brutos.formatoFeed });
}

async function coletarNoticiasMacae(_env) {
  // Desativado em 2026-09-28: noticiasmacae.com retorna HTTP 403 para
  // tráfego de datacenter (Cloudflare Workers). Reavaliação periódica
  // recomendada — se o bloqueio for removido, restaurar a implementação
  // original abaixo (git log).
  return { ok: false, erro: "DESATIVADO_403: noticiasmacae.com bloqueou Workers", brutos: 0, inseridos: 0, novos: 0, duplicados: 0, descartados: 0 };
}

/* OceanPact (oceanpact.com/feed/) tentada e REJEITADA em 2026-09-19: RSS
   real com 10 itens relevantes confirmados via curl externo, mas o
   fetch() do PRÓPRIO Worker recebe um desafio de bot (challenge
   "sgcaptcha", confirmado via debug — resposta de 181 bytes, uma página
   de redirect JS, não o feed real) — bloqueio real específico ao
   tráfego de datacenter/Workers, não contornado. Ver
   docs/SOURCE-REGISTRY.md pra detalhes; candidata a reavaliar
   periodicamente caso a proteção mude. */

/* Generalizado em 2026-09-19 (Missão Growth Engine — Source Registry):
   mesmo parser de RSS que já funcionava só pro PetroNotícias, agora
   reutilizável por qualquer fonte RSS nova (title/link/pubDate — formato
   padrão RSS 2.0, cobre WordPress e a maioria das plataformas de IR). */
function extrairItensRSSGenerico(xml, nomeFonte) {
  const encontrados = [];
  const regexItem = /<item>([\s\S]*?)<\/item>/gi;
  let match;

  while ((match = regexItem.exec(xml)) !== null) {
    const bloco = match[1];
    const linkMatch = bloco.match(/<link>([\s\S]*?)<\/link>/i);
    const tituloMatch = bloco.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
    const pubMatch = bloco.match(/<pubDate>([\s\S]*?)<\/pubDate>/i);
    if (!linkMatch || !tituloMatch) continue;

    const url = limparTexto(linkMatch[1]);
    let title = limparTexto(tituloMatch[1]);
    if (!title || !url) continue;

    // Corrigido em 2026-09-19 (Transocean/SBM Offshore, Source Registry):
    // várias plataformas de IR devolvem o título do RSS já com o nome da
    // empresa colado no fim (" | Transocean Ltd.", " - SBM Offshore") —
    // redundante no OWNews, que já mostra a fonte separadamente (image_
    // credit). Remove só quando o sufixo claramente repete o nome da
    // fonte (nunca corta um " - "/"|" que seja conteúdo real do título).
    title = limparSufixoFonte(title, nomeFonte);

    let publishedAt = null;
    if (pubMatch) {
      const instante = new Date(pubMatch[1].trim()).getTime();
      if (Number.isFinite(instante)) publishedAt = new Date(instante).toISOString();
    }

    adicionarUnico(encontrados, { title, url, source: nomeFonte, publishedAt });
  }
  // Monitor de fontes (29/12/2026): resposta que nem parece feed (ex.: página
  // HTML com 200 depois de migração do site) é erro de interpretação, não
  // "fonte sem notícia". Propriedade do array; não muda o conteúdo.
  encontrados.formatoFeed = /<rss[\s>]|<feed[\s>]|<rdf:RDF[\s>]/i.test(String(xml || '').slice(0, 4000)) ? 'feed' : 'nao_feed';
  return encontrados;
}

/* Fontes internacionais em inglês (Transocean, SBM Offshore): o filtro
   noticiaRelevante() é todo em vocabulário português, sempre rejeitaria
   título em inglês. Mas essas fontes são companhias 100% especializadas
   em offshore — todo press release delas já É sobre o setor por
   construção, diferente de um órgão de governo genérico (MME/ANP também
   publicam sobre etanol, bioenergia, assuntos não-offshore). Por isso o
   filtro aqui é uma EXCLUSÃO curta (avisos corporativos genéricos, não
   notícia de operação/contrato/ativo) em vez de uma lista de permissão —
   sem isso, quase tudo seria descartado por não ter palavra em português. */
const PALAVRAS_EXCLUSAO_CORPORATIVO_GENERICO_EN = [
  "annual general meeting", "notice of annual", "dividend declaration",
  "record date", "conference call and webcast", "schedules ", "webcast information"
];
function noticiaRelevanteInternacionalEn(titulo) {
  const t = titulo.toLowerCase();
  return !PALAVRAS_EXCLUSAO_CORPORATIVO_GENERICO_EN.some((p) => t.includes(p));
}

/* IMPRENSA especializada em inglês (Offshore Energy, Marine Technology
   News — 2026-09-27, expansão do Source Registry): diferente das
   COMPANHIAS acima (Transocean/SBM), onde exclusão curta basta porque
   100% do que elas publicam é do próprio setor. Publicação cobre um
   espectro bem maior — offshore O&G, eólica offshore, subsea, mas
   também pesquisa oceanográfica, cruzeiro, pesca, defesa naval.
   Verificado ao vivo nos feeds reais: "ASL Acoustic Profiler Reveals
   Vertical Migration of Midge Larvae in Lake Malawi" (Marine Technology
   News) não tem nada a ver com o público do OWNews. Por isso aqui é
   ALLOW-LIST de vocabulário offshore/O&G em inglês, mesmo princípio do
   noticiaRelevante() português — não exclusão. Borda de palavra
   reaproveitada do matcher já existente (bateComBordaDePalavraColeta),
   que também protege siglas curtas (rov/psv/lng) de casar por substring. */
const PALAVRAS_NUCLEO_OFFSHORE_EN = [
  // upstream / E&P
  "offshore", "subsea", "oil", "gas", "lng", "flng", "crude", "upstream",
  "exploration", "appraisal", "drilling", "drillship", "rig", "rigs",
  "well", "wells", "wellhead", "reservoir", "seismic", "deepwater",
  "ultra-deepwater", "pre-salt", "presalt", "field development",
  "oilfield", "hydrocarbon", "hydrocarbons", "petroleum",
  // ativos e operação
  "fpso", "fso", "fsru", "platform", "jack-up", "jackup",
  "semi-submersible", "semisubmersible", "topside", "riser", "umbilical",
  "pipelay", "pipeline", "mooring", "tieback", "decommissioning",
  "rov", "auv", "psv", "ahts", "osv", "csv", "survey vessel",
  "supply vessel", "drilling contractor", "shipyard",
  // energia offshore / transição
  "offshore wind", "floating wind", "wind farm", "carbon capture", "ccs",
  // bacias/regiões-chave do setor
  "north sea", "gulf of mexico", "campos basin", "santos basin",
  "guyana", "suriname", "namibia", "west africa", "barents",
  // players e reguladores do setor (nome próprio já é marcador)
  "petrobras", "equinor", "shell", "totalenergies", "exxonmobil",
  "chevron", "eni", "cnooc", "petronas", "aker", "sbm offshore",
  "modec", "yinson", "saipem", "subsea7", "technipfmc", "transocean",
  "seadrill", "valaris", "noble corporation", "fugro", "opec"
];
function noticiaRelevanteImprensaEn(titulo) {
  const t = titulo.toLowerCase();
  if (PALAVRAS_EXCLUSAO_CORPORATIVO_GENERICO_EN.some((p) => t.includes(p))) return false;
  return PALAVRAS_NUCLEO_OFFSHORE_EN.some((p) => bateComBordaDePalavraColeta(t, p));
}

function extrairItensRSSPetroNoticias(xml) {
  const encontrados = extrairItensRSSGenerico(xml, "PetroNotícias");

  return encontrados;
}

/* ---------- Deduplicação entre fontes ----------
   Evita que o mesmo acontecimento real, coberto por fontes diferentes
   (ex.: PPSA e Petrobras noticiando o mesmo leilão), vire duas matérias no
   OWNews. Compara por sobreposição de palavras do título (Jaccard simples,
   ignorando palavras curtas) contra o que já foi publicado nos últimos dias.
   É um critério heurístico, não perfeito — pensado pra ser conservador:
   só pula a inserção quando a semelhança é bem alta. */

function normalizarTituloParaComparacao(t) {
  return String(t || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(new RegExp("[\\u0300-\\u036f]", "g"), "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3);
}

function similaridadeTitulos(a, b) {
  const wa = new Set(normalizarTituloParaComparacao(a));
  const wb = new Set(normalizarTituloParaComparacao(b));
  if (!wa.size || !wb.size) return 0;
  let intersecao = 0;
  for (const w of wa) if (wb.has(w)) intersecao++;
  const uniao = new Set([...wa, ...wb]).size;
  return intersecao / uniao;
}

const LIMIAR_SIMILARIDADE_DUPLICATA = 0.55;
/* Mesmo FATO x mesmo ASSUNTO (Live Newsroom 2026-10-20): com o limiar
   baixo das fontes sensíveis (0,2), "Produção da União atinge 313 mil
   barris" virava duplicata de "Estoques nos EUA caem 8,557 milhões de
   barris" só por "petróleo"+"barris". Abaixo do limiar normal, só é o
   mesmo fato se os títulos dividem um número (valor, data, unidade
   P-82…). O dedup por evento depois da redação (Buddy >= 0,6) continua. */
function mesmoFatoTitulos(a, b, limiar) {
  const s = similaridadeTitulos(a, b);
  if (s >= LIMIAR_SIMILARIDADE_DUPLICATA) return true;
  if (s < limiar) return false;
  const nums = (t) => new Set((String(t || '').match(/\d+(?:[.,]\d+)?/g) || []).map((n) => n.replace(/[.,]/g, '')).filter((n) => n.length >= 2));
  const na = nums(a), nb = nums(b);
  return [...na].some((n) => nb.has(n));
}

/* ---------- Status do Telegram (só leitura, nunca envia nada) ----------
   "próximo candidato" é calculado com TELEGRAM_DRY_RUN forçado "true" no
   env passado pro orquestrador — nunca chama a API real do Telegram,
   mesmo com a automação ligada de verdade. */
// Auditoria operacional 2026-09-17: getChat é leitura pura (não envia
// nada ao canal) e é a única forma barata de confirmar que o bot AINDA
// tem acesso real ao canal configurado — pega exatamente a classe de
// falha que motivou esta auditoria (bot perde acesso, mas o código antigo
// só checava o status HTTP do sendMessage/sendPhoto, nunca o campo "ok" do
// corpo, então um envio rejeitado pelo Telegram era registrado como
// sucesso). Nunca lança — falha aqui vira campo informativo, não exceção.
async function verificarAcessoCanalTelegram(env) {
  try {
    const base = `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}`;
    const resp = await fetch(`${base}/getChat?chat_id=${encodeURIComponent(env.TELEGRAM_CHANNEL_ID)}`);
    const dados = await resp.json();
    if (dados && dados.ok === true) {
      return { ok: true, titulo: dados.result.title || null, username: dados.result.username ? `@${dados.result.username}` : null, tipo: dados.result.type || null };
    }
    return { ok: false, motivo: dados && dados.description ? dados.description : `HTTP ${resp.status} sem "description"`, error_code: dados && dados.error_code };
  } catch (erro) {
    return { ok: false, motivo: `falha ao consultar getChat: ${erro.message}` };
  }
}

async function obterStatusTelegram(env) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHANNEL_ID) {
    return { habilitado: false, motivo: "secrets não configurados" };
  }

  const habilitado = env.TELEGRAM_DRY_RUN === "false";
  const acessoCanal = await verificarAcessoCanalTelegram(env);

  const historicoResp = await buscarHistoricoTelegramPublicados(env);
  if (!historicoResp.ok) {
    return { habilitado, migracao_aplicada: false, motivo: historicoResp.motivo, acesso_ao_canal: acessoCanal };
  }

  const agora = Date.now();
  const estado = computarEstadoEnviosTelegram(historicoResp.historico, agora);
  const ultimo = historicoResp.historico
    .slice()
    .sort((a, b) => new Date(b.published_at) - new Date(a.published_at))[0];

  let ultimoErro = null;
  try {
    const respErro = await fetch(
      `${env.SUPABASE_URL}/rest/v1/telegram_posts?select=error_message,created_at&status=eq.failed&order=created_at.desc&limit=1`,
      { headers: supabaseHeaders(env) }
    );
    if (respErro.ok) {
      const linhas = await respErro.json();
      if (linhas.length) ultimoErro = { mensagem: linhas[0].error_message, em: linhas[0].created_at };
    }
  } catch {
    /* não crítico pro /saude */
  }

  let proximoCandidato = null;
  let motivoUltimoBloqueio = null;
  let ultimoResultado = null;
  let garantiaMeioDia = null;
  try {
    const candidatos = await buscarCandidatosTelegram(env);
    const resultados = await processarArtigosParaTelegram(
      candidatos, historicoResp.historico, "https://ownews.com.br",
      Object.assign(Object.create(env), { TELEGRAM_DRY_RUN: "true" }), { info: () => {} }, agora
    );
    const porId = Object.fromEntries(candidatos.map((a) => [a.id, a]));
    const melhor = resultados.find((r) => r.status === "dry_run");
    if (melhor) {
      proximoCandidato = { titulo: porId[melhor.articleId].title, score: melhor.pontuacao, categoria: melhor.categoria };
      ultimoResultado = "publicaria_no_proximo_envio_real";
    } else {
      // Nada publicaria agora — reporta o motivo do candidato bloqueado
      // com maior pontuação, pra explicar objetivamente "por que não
      // saiu nada" (aguardando intervalo, descartado editorial, expirado
      // etc.) em vez de só dizer "nenhum candidato".
      const bloqueados = resultados
        .filter((r) => r.status !== "ja_publicado" && r.motivo)
        .sort((a, b) => (b.pontuacao || 0) - (a.pontuacao || 0));
      if (bloqueados.length) {
        motivoUltimoBloqueio = { status: bloqueados[0].status, motivo: bloqueados[0].motivo, titulo: porId[bloqueados[0].articleId] ? porId[bloqueados[0].articleId].title : null };
        ultimoResultado = bloqueados[0].status;
      } else {
        ultimoResultado = "nenhum_candidato_elegivel";
      }
    }

    // Garantia mínima diária das 12:00 BRT (Missão Mestre, 2026-09-18):
    // qualquer resultado que não seja "já publicado" nem "descartado por
    // relevância editorial" já passou do limiar de pontuação (>= 8) — ou
    // seja, é um candidato genuinamente elegível, mesmo que algo mais
    // (intervalo, idade, erro) tenha bloqueado o envio nesta passada.
    // 14/11/2026: o slot só publica com score >= LIMIAR_SLOT_TELEGRAM (12). Contar >= 8 aqui gerava
    // "havia candidato elegível (score >= 12)" com o melhor candidato em 8 — falso alarme num dia fraco.
    const candidatosElegiveisHoje = contarElegiveisSlotTelegram(resultados);
    garantiaMeioDia = avaliarGarantiaMeioDiaTelegram(estado, agora, candidatosElegiveisHoje);
  } catch {
    /* não crítico pro /saude */
  }

  // Próxima janela = próximo slot BRT (08:50 ou 17:50)
  const proximaJanela = (() => {
    try {
      const brt = new Date(agora - OFFSET_BRT_MS);
      const todayMin = brt.getUTCHours() * 60 + brt.getUTCMinutes();
      for (const s of SLOTS_NOTICIAS_TELEGRAM) {
        const slotMin = s.horaAlvoBRT * 60 + s.minAlvoBRT;
        if (todayMin < slotMin) {
          const todayBase = Date.UTC(brt.getUTCFullYear(), brt.getUTCMonth(), brt.getUTCDate()) + OFFSET_BRT_MS;
          return new Date(todayBase + slotMin * 60000).toISOString();
        }
      }
      const tomorrowBase = Date.UTC(brt.getUTCFullYear(), brt.getUTCMonth(), brt.getUTCDate() + 1) + OFFSET_BRT_MS;
      return new Date(tomorrowBase + (8 * 60 + 50) * 60000).toISOString();
    } catch { return null; }
  })();

  let agendadorStatus = null;
  try {
    if (env.SAUDE_KV) {
      const hojeStr = dataBRTString(agora);
      const [boletimRaw, dicaRaw, slotManhaRaw, slotTardeRaw] = await Promise.all([
        env.SAUDE_KV.get("telegram_boletim_ultimo"),
        env.SAUDE_KV.get("telegram_dica_ultima"),
        env.SAUDE_KV.get("telegram_slot_manha_dia"),
        env.SAUDE_KV.get("telegram_slot_tarde_dia"),
      ]);
      const boletimDados = boletimRaw ? JSON.parse(boletimRaw) : null;
      const dicaDados = dicaRaw ? JSON.parse(dicaRaw) : null;
      agendadorStatus = {
        boletim_hoje: boletimDados ? boletimDados.dia === hojeStr : false,
        dica_hoje: dicaDados ? dicaDados.dia === hojeStr : false,
        boletim_ultimo_em: boletimDados ? boletimDados.em : null,
        dica_ultima_em: dicaDados ? dicaDados.em : null,
        slot_manha_hoje: slotManhaRaw === hojeStr,
        slot_tarde_hoje: slotTardeRaw === hojeStr,
      };
    }
    // Dicas Offshore (08/11/2026): catálogo validado, último ciclo e alerta interno (nunca público).
    const cat = resumoCatalogoDicas(agora);
    let ciclo = null;
    try { if (env.TELEGRAM_AGENDADOR_DO) { const r = await env.TELEGRAM_AGENDADOR_DO.get(env.TELEGRAM_AGENDADOR_DO.idFromName("global")).fetch("https://agendador.interno/dicas-status"); ciclo = r.ok ? (await r.json()).ultimo_ciclo : null; } } catch {}
    const utilizaveis = cat.validadas - cat.validacao_vencida;
    agendadorStatus = Object.assign(agendadorStatus || {}, { dicas: Object.assign(cat, {
      ultimo_ciclo_em: ciclo ? ciclo.em : null, ultima_enviada: ciclo && ciclo.enviado ? ciclo.escolhida : null,
      cadencia: 'a cada ' + DICA_CADENCIA_DIAS + ' dias, 12:00 BRT (âncora ' + DICA_CADENCIA_ANCORA + ')',
      hoje_tem_ciclo: diaDeCicloDica(agora),
      proxima_execucao: proximoCicloDica(agora, !!(ciclo && ciclo.dia === dataBRTString(agora))),
      status: diaDeCicloDica(agora) && !(ciclo && ciclo.dia === dataBRTString(agora)) ? 'ciclo hoje às 12:00 BRT' : 'aguardando próximo ciclo',
      ultimo_bloqueio: ciclo ? (ciclo.tentativas || []).filter((x) => x.veredito === 'BLOCK').map((x) => x.id + ': ' + x.motivos.join(',')).slice(0, 3) : [],
      alerta: utilizaveis < 10 ? 'poucas dicas utilizáveis (' + utilizaveis + ') — reauditar o catálogo' : (ciclo && !ciclo.enviado && !ciclo.dry_run ? 'último ciclo sem envio: ' + (ciclo.motivo || 'falha') : null) }) });
  } catch { /* não crítico pro /saude */ }

  return {
    habilitado,
    acesso_ao_canal: acessoCanal,
    ativado_em: TELEGRAM_ATIVADO_EM,
    migracao_aplicada: true,
    curadoria_modelo: "2 notícias/dia",
    curadoria_slots_brt: ["08:50", "17:50"],
    limiar_slot: LIMIAR_SLOT_TELEGRAM,
    limiar_breaking: LIMIAR_BREAKING_TELEGRAM,
    ultimo_envio: ultimo ? ultimo.published_at : null,
    ultimo_resultado: ultimoResultado,
    motivo_ultimo_bloqueio: motivoUltimoBloqueio,
    proxima_janela: proximaJanela,
    enviados_hoje: estado.enviadosHoje,
    limite_diario_normal: LIMITE_NORMAL_POR_DIA_TELEGRAM,
    ultimo_erro: ultimoErro,
    proximo_candidato: proximoCandidato,
    garantia_minima_diaria: garantiaMeioDia,
    agendador: agendadorStatus
  };
}

/* ---------- Monitor de saúde editorial ----------
   Endpoint de operação (GET /saude), só leitura, sem escrever nada.
   Serve pra responder objetivamente: "o OWNews está ficando sem notícia
   nova?" e "o Telegram está saudável?" — sem depender de alguém perceber
   isso olhando a Home visualmente, como aconteceu numa rodada anterior. */
/* Observabilidade da automação (P0.3) — grava/lê em Workers KV (binding
   SAUDE_KV). Nunca lança erro: falha de KV nunca pode derrubar o coletor
   nem deixar /saude fora do ar (nesse caso, automacao vem null e /saude
   segue respondendo com o resto). Não expõe nenhum secret — só contagens,
   timestamps e mensagens de erro já públicas nos logs. */
async function registrarExecucaoEmKV(env, dados) {
  try {
    if (!env.SAUDE_KV) return;
    await env.SAUDE_KV.put("ultima_execucao", JSON.stringify(dados));
  } catch {
    // observabilidade nunca pode quebrar o coletor
  }
  await registrarMonitorFontes(env, dados);
}

/* ---------- Monitor por fonte (29/12/2026) ----------
   Motivo: o Portos e Navios ficou 17 dias com 0 itens (site migrou e o feed
   antigo passou a devolver HTML com 200) sem nenhum alerta, porque
   "ultima_execucao" só guarda a rodada mais recente e "ok: true" com zero
   itens parecia normal. Agora cada rodada atualiza, por fonte, o último
   estado e desde quando ela falha. Uma chave de KV, 1 leitura e 1 escrita
   por rodada; só estados e datas (nenhum dado pessoal).
   Estados:
     COLETANDO           leu itens e publicou algo nesta rodada
     SEM_NOVAS           funcionando: leu itens, nada novo/relevante entrou
     ZERO_BRUTOS         respondeu, mas a leitura não achou nenhum item
     INDISPONIVEL        HTTP de erro, tempo esgotado ou falha de rede
     ERRO_INTERPRETACAO  resposta não é feed ou erro ao interpretar
   Vão para /saude → Command Center:
     nivel "alerta": falha contínua (ZERO_BRUTOS/INDISPONIVEL/ERRO_INTERPRETACAO)
       ≥ 24 h; deixa o Editorial em Atenção.
     nivel "aviso": lendo itens, mas sem nenhuma publicação há ≥ 10 dias;
       só informa (fontes pequenas como PPSA/MME passam semanas sem pauta). */
const MONITOR_FONTES_CHAVE = "monitor_fontes";
const MONITOR_FALHA_ALERTA_H = 24;
const MONITOR_SEM_PUBLICAR_ALERTA_D = 10;
const MONITOR_ROTULOS = {
  COLETANDO: "coletando", SEM_NOVAS: "funcionando, sem notícia nova",
  ZERO_BRUTOS: "zero itens na leitura", INDISPONIVEL: "indisponível",
  ERRO_INTERPRETACAO: "erro ao interpretar o conteúdo"
};

function classificarResultadoFonte(r) {
  if (!r || typeof r !== "object" || r.adiada_orcamento) return null;
  if (r.ok === false) {
    return /HTTP \d|falhou|timeout|timed out|abort|network|fetch/i.test(String(r.erro || "")) ? "INDISPONIVEL" : "ERRO_INTERPRETACAO";
  }
  if (r.formato_feed === "nao_feed") return "ERRO_INTERPRETACAO";
  if (typeof r.brutos === "number" && r.brutos === 0) return "ZERO_BRUTOS";
  return (r.inseridas || 0) > 0 ? "COLETANDO" : "SEM_NOVAS";
}

function atualizarMonitorFontes(anterior, resultados, agoraIso) {
  const monitor = Object.assign({}, anterior && typeof anterior === "object" ? anterior : {});
  for (const [id, r] of Object.entries(resultados || {})) {
    const status = classificarResultadoFonte(r);
    if (!status) continue;
    const e = Object.assign({}, monitor[id] || {});
    const falha = status === "ZERO_BRUTOS" || status === "INDISPONIVEL" || status === "ERRO_INTERPRETACAO";
    e.status = status;
    e.em = agoraIso;
    if (!e.desde) e.desde = agoraIso;
    if (falha) { if (!e.falha_desde) e.falha_desde = agoraIso; } else { e.ultimo_ok_em = agoraIso; delete e.falha_desde; }
    if ((r.inseridas || 0) > 0) e.ultima_insercao_em = agoraIso;
    if (typeof r.brutos === "number") e.brutos = r.brutos;
    if (r.erro) e.erro = String(r.erro).slice(0, 120); else delete e.erro;
    monitor[id] = e;
  }
  return monitor;
}

function alertasMonitorFontes(monitor, agoraMs) {
  const alertas = [];
  const nomeDe = (id) => ((FONTES_REGISTRY.find((f) => f.id === id) || {}).nome) || id;
  const dur = (ms) => ms >= 48 * 3600000 ? Math.floor(ms / 86400000) + " dias" : Math.floor(ms / 3600000) + " h";
  for (const [id, e] of Object.entries(monitor || {})) {
    if (!e || !e.status) continue;
    if (e.falha_desde) {
      const ms = agoraMs - Date.parse(e.falha_desde);
      if (ms >= MONITOR_FALHA_ALERTA_H * 3600000) alertas.push({ fonte: id, nome: nomeDe(id), nivel: "alerta", tipo: e.status, ha_horas: Math.floor(ms / 3600000), texto: nomeDe(id) + ": " + MONITOR_ROTULOS[e.status] + " há " + dur(ms) });
      continue;
    }
    const base = e.ultima_insercao_em || e.desde;
    const ms = base ? agoraMs - Date.parse(base) : 0;
    if (ms >= MONITOR_SEM_PUBLICAR_ALERTA_D * 86400000) alertas.push({ fonte: id, nome: nomeDe(id), nivel: "aviso", tipo: "SEM_PUBLICAR", ha_horas: Math.floor(ms / 3600000), texto: nomeDe(id) + ": lendo itens, mas nada publicado há " + dur(ms) + (e.ultima_insercao_em ? "" : " (desde o início do monitor)") });
  }
  return alertas;
}

async function registrarMonitorFontes(env, dados) {
  try {
    if (!env.SAUDE_KV || !dados || !dados.resultados) return;
    const anterior = JSON.parse((await env.SAUDE_KV.get(MONITOR_FONTES_CHAVE)) || "null");
    const monitor = atualizarMonitorFontes(anterior, dados.resultados, dados.fim || new Date().toISOString());
    await env.SAUDE_KV.put(MONITOR_FONTES_CHAVE, JSON.stringify(monitor));
  } catch {
    // monitor nunca pode quebrar o coletor
  }
}

async function obterMonitorFontes(env) {
  try {
    if (!env.SAUDE_KV) return null;
    const monitor = JSON.parse((await env.SAUDE_KV.get(MONITOR_FONTES_CHAVE)) || "null");
    if (!monitor) return null;
    const alertas = alertasMonitorFontes(monitor, Date.now());
    return { fontes: monitor, alertas, regras: { falha_continua_h: MONITOR_FALHA_ALERTA_H, sem_publicar_dias: MONITOR_SEM_PUBLICAR_ALERTA_D } };
  } catch {
    return null;
  }
}

async function obterUltimaExecucaoDoKV(env) {
  try {
    if (!env.SAUDE_KV) return null;
    const bruto = await env.SAUDE_KV.get("ultima_execucao");
    return bruto ? JSON.parse(bruto) : null;
  } catch {
    return null;
  }
}

// Seção F (P0 IMEDIATO, 2026-09-17): agrega os resultados brutos por fonte
// em contagens editoriais explícitas para /saude. "descartados" soma três
// motivos distintos e reais (nunca inventados): não passou no filtro de
// relevância, foi pulado por duplicidade com algo já publicado (só fontes
// com dedupe entre fontes), ou deu erro ao processar (ex.: ERRO_DATA).
function resumirFontesDaExecucao(execucao) {
  if (!execucao || !execucao.resultados) {
    return {
      fontes_executadas: [], fontes_ok: [], fontes_com_erro: [],
      encontrados: 0, relevantes: 0, novos: 0, duplicados: 0, descartados: 0,
      motivo_dos_descartes: {}
    };
  }
  const fontesOk = [];
  const fontesComErro = [];
  const fontesExecutadas = Object.keys(execucao.resultados);
  let encontrados = 0, relevantes = 0, novos = 0, duplicados = 0, descartados = 0;
  const motivos = {};
  const somarMotivo = (motivo, n = 1) => { motivos[motivo] = (motivos[motivo] || 0) + n; };

  for (const [fonte, r] of Object.entries(execucao.resultados)) {
    if (!r || r.ok === false) { fontesComErro.push({ fonte, erro: r ? r.erro : "resultado ausente" }); continue; }
    fontesOk.push(fonte);
    encontrados += r.brutos ?? r.encontradas ?? 0;
    relevantes += r.encontradas || 0;
    novos += r.inseridas || 0;
    duplicados += r.duplicadas || 0;

    if (r.descartadas_relevancia) {
      descartados += r.descartadas_relevancia;
      somarMotivo("não passou no filtro de relevância editorial", r.descartadas_relevancia);
    }
    if (Array.isArray(r.puladas_por_duplicidade) && r.puladas_por_duplicidade.length) {
      descartados += r.puladas_por_duplicidade.length;
      somarMotivo("duplicidade com matéria já publicada (outra fonte)", r.puladas_por_duplicidade.length);
    }
    for (const item of r.noticias || []) {
      if (item.status === "erro") {
        descartados++;
        somarMotivo(item.erro || "erro desconhecido ao processar");
      }
      if (item.status === "editorial_incomplete") {
        descartados++;
        somarMotivo("gate editorial: " + (item.motivo || "incompleto"));
      }
    }
  }

  let traduzidas = 0, bloqueadas_idioma = 0, falhas_traducao = 0;
  for (const r of Object.values(execucao.resultados)) {
    if (!r || r.ok === false) continue;
    traduzidas += r.traduzidas || 0;
    bloqueadas_idioma += r.bloqueadas_idioma || 0;
    falhas_traducao += r.falhas_traducao || 0;
  }

  return {
    fontes_executadas: fontesExecutadas,
    fontes_ok: fontesOk,
    fontes_com_erro: fontesComErro,
    encontrados, relevantes, novos, duplicados, descartados,
    traduzidas, bloqueadas_idioma, falhas_traducao,
    motivo_dos_descartes: motivos
  };
}

function resumirFunilResultados(resultados) {
  const f = { FOUND: 0, FETCHED: 0, PARSED: 0, RECENT_24H: 0, RELEVANT: 0, DUPLICATE: 0, REJECTED_DATE: 0, REJECTED_RELEVANCE: 0, REJECTED_OTHER: 0, INSERTED: 0, ERROR: 0, traduzidas: 0, bloqueadas_idioma: 0, falhas_traducao: 0, recentes_rejeitadas: [], SOURCE_COVERAGE: {} };
  for (const [fonte, r] of Object.entries(resultados || {})) {
    f.SOURCE_COVERAGE[fonte] = { consulted: true, responded: !!r && r.ok !== false, recent_6h: 0, recent_12h: 0, recent_24h: r && r.recentes_24h || 0, error: r && r.ok === false ? r.erro : null };
    if (!r || r.ok === false) { f.ERROR++; continue; }
    f.FOUND += r.brutos ?? r.encontradas ?? 0;
    f.FETCHED += r.brutos ?? r.encontradas ?? 0;
    f.PARSED += r.brutos ?? r.encontradas ?? 0;
    f.SOURCE_COVERAGE[fonte].recent_6h = r.recentes_6h || 0;
    f.SOURCE_COVERAGE[fonte].recent_12h = r.recentes_12h || 0;
    f.RECENT_24H += r.recentes_24h || 0;
    f.RELEVANT += r.encontradas || 0;
    f.DUPLICATE += r.duplicadas || 0;
    for (const n of r.puladas_por_duplicidade || []) {
      const h = n.published_at ? (Date.now() - new Date(n.published_at).getTime()) / 3600000 : Infinity;
      if (h >= 0 && h <= 24 && f.recentes_rejeitadas.length < 5) f.recentes_rejeitadas.push({ titulo: n.titulo, fonte: n.fonte_existente || null, published_at: n.published_at, motivo_exato_da_rejeicao: n.motivo_exato_da_rejeicao, parecido_com: n.parecido_com });
    }
    f.REJECTED_DATE += r.rejeitadas_data || 0;
    f.REJECTED_RELEVANCE += r.descartadas_relevancia || 0;
    f.INSERTED += r.inseridas || 0;
    f.traduzidas += r.traduzidas || 0;
    f.bloqueadas_idioma += r.bloqueadas_idioma || 0;
    f.falhas_traducao += r.falhas_traducao || 0;
    for (const n of r.noticias || []) if (n.status === 'erro') f.ERROR++;
    for (const n of r.recentes_rejeitadas || []) if (f.recentes_rejeitadas.length < 5) f.recentes_rejeitadas.push(n);
  }
  f.REJECTED_OTHER = Math.max(0, f.FOUND - f.RELEVANT - f.DUPLICATE - f.REJECTED_RELEVANCE - f.REJECTED_DATE - f.INSERTED - f.ERROR);
  return f;
}

// Horas UTC fixas dos dois cron triggers (ver wrangler.jsonc) — usado só
// para calcular "próxima execução" em /saude, nunca para decidir o que
// executar de verdade (isso é sempre o Cloudflare, via event.cron).
const HORAS_CRON_UTC = [8, 11, 14, 17, 20, 22];
function calcularProximaExecucao(agora) {
  const candidatos = [];
  for (const h of HORAS_CRON_UTC) {
    for (const m of [20, 50]) {
      const d = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), agora.getUTCDate(), h, m, 0));
      if (d.getTime() > agora.getTime()) candidatos.push(d);
    }
  }
  if (!candidatos.length) {
    // nada mais hoje (UTC) — primeiro horário de amanhã
    const amanha = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), agora.getUTCDate() + 1, HORAS_CRON_UTC[0], 20, 0));
    return amanha.toISOString();
  }
  candidatos.sort((a, b) => a.getTime() - b.getTime());
  return candidatos[0].toISOString();
}

// Item 29/77 da missão: falha do OffVoos nunca vira "site fora" — estado
// próprio (healthy/degraded/stale/unavailable), nunca herda a lógica do
// health editorial. Não expõe nenhum segredo (só timestamps/contagens).
async function avaliarSaudeOffVoos(env) {
  const snapshot = await obterSnapshotOffVoosDoKV(env);
  const backoff = await obterBackoffOffVoosDoKV(env);
  const agora = Date.now();

  const proximoFetch = new Date(Math.ceil(agora / 180000) * 180000).toISOString();

  if (!snapshot) {
    return {
      habilitado: true,
      estado: "unavailable",
      ultimo_fetch: null, ultimo_sucesso: null, ultimo_erro: null, idade_dados_min: null,
      aeroportos_monitorados: OFFVOOS_HUBS.length, aeroportos_com_dados: 0,
      proximo_fetch: proximoFetch,
      em_backoff: !!(backoff && backoff.ate > agora),
      observacao: "Coletor de OffVoos ainda não rodou nesta implantação (aguarde o próximo disparo do cron isolado, a cada 5min)."
    };
  }

  // Idade = última verificação bem-sucedida (o snapshot só muda quando os voos mudam).
  const ultimaVerificacao = Math.max(new Date(snapshot.atualizado_em).getTime() || 0, new Date(snapshot.verificado_em || 0).getTime() || 0);
  const idadeMin = Math.round((agora - ultimaVerificacao) / 60000);
  const comDados = snapshot.aeroportos.filter((a) => a.status === "ok").length;
  const comErro = snapshot.aeroportos.filter((a) => a.status === "error");

  let estado;
  if (backoff && backoff.ate > agora) estado = "degraded";
  else if (comDados === 0) estado = "unavailable";
  else if (idadeMin > 30) estado = "stale";
  else if (comErro.length > 0) estado = "degraded";
  else estado = "healthy";

  return {
    habilitado: true,
    estado,
    ultimo_fetch: snapshot.atualizado_em,
    ultimo_sucesso: comDados > 0 ? (snapshot.verificado_em || snapshot.atualizado_em) : null,
    dados_mudaram_em: snapshot.atualizado_em,
    ultimo_erro: comErro.length ? comErro[0].erro : null,
    idade_dados_min: idadeMin,
    aeroportos_monitorados: OFFVOOS_HUBS.length,
    aeroportos_com_dados: comDados,
    proximo_fetch: proximoFetch,
    em_backoff: !!(backoff && backoff.ate > agora)
  };
}

/* Radar Offshore (05/11/2026; desde 28/11 no GitHub Actions, acionado pela Cloudflare): de 31/10 a 04/11 o agendamento simplesmente
   não existia e ninguém viu. Aqui: quando o snapshot foi gerado (última execução real) e a competência
   dos dados (mês de produção da ANP). > 30 h sem snapshot novo = desatualizado. */
async function avaliarRadarOffshore() {
  try {
    const r = await fetch("https://ownews.com.br/radar-offshore/api/resumo", { signal: AbortSignal.timeout(5000) });
    const j = r.ok ? await r.json() : null;
    if (!j || !j.atualizado_em) return { estado: "sem_dados" };
    const idadeH = Math.round((Date.now() - new Date(j.atualizado_em).getTime()) / 360000) / 10;
    return { estado: idadeH > 30 ? "desatualizado" : "healthy", gerado_em: j.atualizado_em, idade_h: idadeH, competencia_producao: (j.producao && j.producao.mes) || null };
  } catch (e) { return { estado: "indisponivel", erro: String(e && e.message || e).slice(0, 80) }; }
}
async function avaliarAeroportosMeteo(env) {
  const snapshot = await obterSnapshotAeroportosDoKV(env);
  if (!snapshot || !Array.isArray(snapshot.aeroportos)) {
    return {
      fetched_at: null,
      total: 0,
      com_dado: 0,
      verde: 0,
      amarelo: 0,
      vermelho: 0,
      sem_info: 0,
      estado: "sem_snapshot",
      observacao: "Snapshot meteorológico ainda não disponível. Visite /aeroportos para iniciar o cache."
    };
  }
  const total = snapshot.aeroportos.length;
  const verde = snapshot.aeroportos.filter((e) => extrairIcaoEStatus(e).status === "g").length;
  const amarelo = snapshot.aeroportos.filter((e) => extrairIcaoEStatus(e).status === "y").length;
  const vermelho = snapshot.aeroportos.filter((e) => extrairIcaoEStatus(e).status === "r").length;
  const comDado = snapshot.aeroportos.filter((e) => (e.clima || {}).horarioUTC).length;
  const semInfo = total - verde - amarelo - vermelho;
  // 05/11/2026: estado = saúde do SISTEMA (há dado, e recente); a condição do tempo (aeroporto amarelo/
  // vermelho) é informação meteorológica e vai em condicao_meteo — antes um teto baixo virava "degradado".
  // O snapshot só é renovado por visita a /aeroportos (que sempre consulta a REDEMET ao vivo): 6 h de folga.
  const idadeH = snapshot.fetched_at ? (Date.now() - new Date(snapshot.fetched_at).getTime()) / 3600000 : Infinity;
  const estado = comDado === 0 ? "sem_dados" : idadeH > 6 ? "desatualizado" : "healthy";
  const condicaoMeteo = vermelho > 0 ? "vermelho" : amarelo > 0 ? "amarelo" : "verde";
  return {
    fetched_at: snapshot.fetched_at || null,
    total,
    com_dado: comDado,
    verde,
    amarelo,
    vermelho,
    sem_info: semInfo,
    estado,
    condicao_meteo: condicaoMeteo
  };
}

async function contarArtigosEmRevisao(env) {
  if (!env.SUPABASE_URL || !env.SUPABASE_KEY) return 0;
  try {
    const resp = await fetch(
      `${env.SUPABASE_URL}/rest/v1/articles?select=id&status=in.(draft,rejected)&is_sensitive=eq.true&limit=1`,
      { headers: { ...supabaseHeaders(env), 'Prefer': 'count=exact', 'Range': '0-0' } }
    );
    if (!resp.ok) return 0;
    const cr = resp.headers.get('Content-Range');
    if (cr) { const m = cr.match(/\/(\d+)$/); if (m) return parseInt(m[1], 10) || 0; }
    return 0;
  } catch { return 0; }
}

async function avaliarSaudeEditorial(env) {
  const execucaoKV = await obterUltimaExecucaoDoKV(env);
  const sourceCoverage = execucaoKV && execucaoKV.funil ? execucaoKV.funil.SOURCE_COVERAGE || {} : {};
  const resumoFontes = resumirFontesDaExecucao(execucaoKV);
  const telegramStatus = await obterStatusTelegram(env);
  const offvoosStatus = await avaliarSaudeOffVoos(env);
  const mercadoStatus = await avaliarSaudeMercado(env);
  const automacao = {
    ultimo_trigger: execucaoKV ? execucaoKV.inicio : null,
    // KV guarda só a última execução (não um histórico) — "último sucesso"
    // só pode ser afirmado quando essa última execução não terminou em erro;
    // não inventamos uma execução bem-sucedida anterior que não temos como provar.
    ultimo_sucesso: execucaoKV && !execucaoKV.erro ? execucaoKV.fim : null,
    ultimo_grupo: execucaoKV ? execucaoKV.grupo : null,
    // "cron" (janela fixa original) ou "varredura_horaria" (Fase 7,
    // 2026-09-18 — Durable Object Alarm cobrindo as 24h) — distingue as
    // duas origens sem esconder qual delas rodou por último.
    ultima_origem: execucaoKV ? (execucaoKV.origem || "cron") : null,
    ultima_execucao_concluida_em: execucaoKV ? execucaoKV.fim : null,
    duracao_ms: execucaoKV ? execucaoKV.duracao_ms : null,
    proximo_trigger: calcularProximaExecucao(new Date()),
    fontes_executadas: resumoFontes.fontes_executadas,
    fontes_ok: resumoFontes.fontes_ok,
    fontes_com_erro: resumoFontes.fontes_com_erro,
    encontrados: resumoFontes.encontrados,
    relevantes: resumoFontes.relevantes,
    novos: resumoFontes.novos,
    duplicados: resumoFontes.duplicados,
    descartados: resumoFontes.descartados,
    motivo_dos_descartes: resumoFontes.motivo_dos_descartes,
    telegram_ultimo_resultado: telegramStatus.ultimo_resultado ?? null,
    // Não existe camada de cache entre o banco e a Home: o client busca a
    // Supabase diretamente a cada carregamento (ver carregarNoticiasAoVivo
    // no ownews-git). Fica null de propósito — inventar um timestamp de
    // cache aqui seria mascarar frescor, exatamente o que este campo existe
    // pra evitar.
    cache_atualizado_em: null,
    erro_execucao: execucaoKV ? execucaoKV.erro : null,
    observacao: execucaoKV ? null : "SAUDE_KV ainda sem nenhuma execução registrada (normal logo após ativar esta observabilidade — aguarde o próximo disparo do cron).",
    observacao_cache: "OWNews não tem camada de cache de artigos: a Home busca a Supabase ao vivo no navegador a cada carregamento. cache_atualizado_em é sempre null por não existir esse cache."
  };

  const desde = new Date(Date.now() - 7 * 86400000).toISOString();
  const endpoint =
    `${env.SUPABASE_URL}/rest/v1/articles` +
    `?select=title,published_at,created_at,image_credit,image_url,buddy_source&status=eq.published&published_at=gte.${encodeURIComponent(desde)}` +
    `&order=published_at.desc`;

  const resposta = await fetch(endpoint, { headers: supabaseHeaders(env) });
  if (!resposta.ok) {
    return { ok: false, erro: `Supabase respondeu HTTP ${resposta.status}` };
  }

  const artigos = await resposta.json();
  const agora = Date.now();

  // Missão Mestre, 2026-09-18, seção "imagem obrigatória" — quantos dos
  // artigos publicados nos últimos 7 dias têm foto própria (image_url) vs
  // quantos dependem do fallback editorial aplicado em tempo de render na
  // página da matéria (ownews-git/imagemComFallbackServidor). Nenhum
  // artigo fica sem imagem NA PÁGINA (o fallback garante isso), mas esta
  // contagem mede a saúde real da EXTRAÇÃO de imagem nas fontes.
  // Anti-repetição (P1, 2026-09-19): mesma lógica de agrupamento do
  // backfill (corrigirImagensBannerRepetidas) e do bloqueio dinâmico na
  // coleta (imagemPareceBannerRepetidoDaFonte), só que como MEDIÇÃO — se
  // este número voltar a subir depois do deploy, é sinal de um banner novo
  // ainda não coberto (fonte diferente do PetroNotícias, por exemplo).
  const gruposImagem = new Map();
  for (const a of artigos) {
    if (!a.image_url || !a.image_credit) continue;
    const chave = `${a.image_credit}|${a.image_url}`;
    gruposImagem.set(chave, (gruposImagem.get(chave) || 0) + 1);
  }
  const gruposRepetidos = [...gruposImagem.entries()].filter(([, n]) => n >= 3);

  const imagens = {
    artigos_avaliados_7d: artigos.length,
    com_imagem_propria: artigos.filter((a) => a.image_url).length,
    sem_imagem_propria_usa_fallback: artigos.filter((a) => !a.image_url).length,
    grupos_imagem_repetida_3mais: gruposRepetidos.length,
    detalhe_grupos_repetidos: gruposRepetidos.map(([chave, n]) => ({ chave, ocorrencias: n })),
    // Saúde compacta para o Command Center (04/11/2026): 24 h, cobertura 7 d e as fontes com pior foto real.
    janela_24h: (() => { const r = artigos.filter((a) => agora - new Date(a.created_at || a.published_at).getTime() <= 86400000); return { publicadas: r.length, foto_real: r.filter((a) => a.image_url).length, capa_editorial: r.filter((a) => !a.image_url).length }; })(),
    cobertura_real_7d_pct: artigos.length ? Math.round(artigos.filter((a) => a.image_url).length / artigos.length * 100) : null,
    piores_fontes_7d: (() => { const m = {}; for (const a of artigos) { const f = a.image_credit || '?'; m[f] = m[f] || { fonte: f, total: 0, foto_real: 0 }; m[f].total++; if (a.image_url) m[f].foto_real++; }
      return Object.values(m).filter((x) => x.total >= 2 && x.foto_real < x.total).map((x) => Object.assign(x, { pct: Math.round(x.foto_real / x.total * 100) })).sort((x, y) => x.pct - y.pct || y.total - x.total).slice(0, 4); })(),
    observacao: "Sem image_url própria a matéria mostra a capa editorial OWNews (gráfica, nunca finge ser foto do fato). Este contador mede a extração de foto real na fonte; foto que não passa na validação dos bytes (tamanho, formato) não é gravada.",
    observacao_repeticao: "grupos_imagem_repetida_3mais > 0 nos últimos 7 dias indica um banner/template ainda não bloqueado (ver IMAGENS_BANNER_CONHECIDAS e imagemPareceBannerRepetidoDaFonte) — rodar POST /corrigir-imagens-banner corrige o histórico já publicado; a coleta nova já bloqueia sozinha a partir da 3ª ocorrência."
  };

  // Seção 10 da Missão Mestre (PT/EN/ES real) ainda não foi implementada —
  // reportar status honesto em vez de omitir o campo ou inventar números.
  // Tradução EN→PT ativa desde 2026-09-28: Workers AI @cf/meta/m2m100-1.2b.
  const traducao = {
    habilitado: !!env.AI,
    modelo: "@cf/meta/m2m100-1.2b",
    fontes_en: [...FONTES_IDIOMA_EN],
    traduzidas_ultima_exec: resumoFontes.traduzidas || 0,
    bloqueadas_ultima_exec: resumoFontes.bloqueadas_idioma || 0,
    falhas_ultima_exec: resumoFontes.falhas_traducao || 0,
    motivo: env.AI
      ? "Tradução EN→PT ativa via Workers AI. Artigos em inglês são traduzidos antes de publicar; se falhar, o artigo não é publicado em EN."
      : "AI binding ausente — tradução não operacional."
  };

  if (!artigos.length) {
    return {
      ok: true,
      estado: "SEM_ATUALIZACAO",
      home_stale: true,
      last_collected_article_at: null,
      horas_desde_ultima_coleta: null,
      articles_last_6h: 0,
      articles_last_12h: 0,
      articles_last_24h: 0,
      articles_last_48h: 0,
      home_oldest_article_hours: null,
      home_articles_24h: 0,
      last_article_published_at: null,
      last_discovery_run: execucaoKV ? execucaoKV.inicio : null,
      HOME_FRESHNESS: "DEGRADED",
      saude_editorial: calcularSaudeEditorial({ agora, artigos: [], gate: await obterGateEditorialStats(env), automacao }),
      HOME_VISIBLE_ARTICLES_OVER_24H: 0,
      SOURCE_COVERAGE: sourceCoverage,
      sources_active_24h: [],
      automacao,
      fontes: classificarSaudeFontes(execucaoKV),
      monitor_fontes: await obterMonitorFontes(env),
      telegram: telegramStatus,
      offvoos: offvoosStatus,
      mercado: mercadoStatus,
      aeroportos_meteo: await avaliarAeroportosMeteo(env),
      imagens,
      traducao,
      agenda_scan: await obterAgendaScan(env),
      revisao_pendente: await contarArtigosEmRevisao(env),
      jobs_open: null,
      jobs_talent_pool: null,
      jobs_suspect: null,
      jobs_closed_24h: null,
      jobs_last_run: null,
      jobs_sources_ok: [],
      jobs_sources_error: [],
      jobs_blocked: "Tabela jobs dedicada ausente; migration DDL preparada em docs/MIGRATION-JOBS-TABLE.sql."
    };
  }

  const lastCollectedAt = artigos[0].published_at;
  const horasDesdeUltima = (agora - new Date(lastCollectedAt).getTime()) / 3600000;

  const ultimas6h = artigos.filter(a => (agora - new Date(a.published_at).getTime()) / 3600000 <= 6);
  const ultimas12h = artigos.filter(a => (agora - new Date(a.published_at).getTime()) / 3600000 <= 12);
  const ultimas24h = artigos.filter(a => (agora - new Date(a.published_at).getTime()) / 3600000 <= 24);
  const ultimas48h = artigos.filter(a => (agora - new Date(a.published_at).getTime()) / 3600000 <= 48);
  const fontesAtivas24h = [...new Set(ultimas24h.map(a => a.image_credit).filter(Boolean))];
  const idadesHome24h = ultimas24h.map(a => (agora - new Date(a.published_at).getTime()) / 3600000).filter(Number.isFinite);
  const homeOldestHours = idadesHome24h.length ? Math.round(Math.max(...idadesHome24h) * 10) / 10 : null;
  const homeFreshness = ultimas24h.length ? "OK" : "DEGRADED";

  // Limiares simples e documentados, não "mágicos": ~2,5-3h é o intervalo
  // normal do cron, então 12h sem nada já é ao menos 4-5 janelas perdidas;
  // 48h é o ponto em que já dá pra afirmar com segurança que parou (foi
  // exatamente o que aconteceu nesta rodada, ~63h).
  let estado;
  if (horasDesdeUltima <= 12) estado = "SAUDAVEL";
  else if (horasDesdeUltima <= 48) estado = "ATENCAO";
  else estado = "SEM_ATUALIZACAO";

  // HOME_STALE (P18, Missão Contínua): mesmo limiar do stale guard do
  // EditorialPoller (6h) — sinal simples e direto pra quem olha /saude
  // sem precisar interpretar horas_desde_ultima_coleta manualmente.
  const LIMIAR_HORAS_HOME_STALE = 6;
  const homeStale = horasDesdeUltima > LIMIAR_HORAS_HOME_STALE;
  const gateStats = await obterGateEditorialStats(env);

  const tecPend = await resumirFalhasTecnicas(env, agora);
  // 09/11/2026: banco com matéria recente e Home vazia é BUG de apresentação — diferente de "zero
  // matérias". Pergunta à própria Home (mesma seleção do SSR) quantos itens ela monta agora.
  let portalHome = null;
  try {
    const r = await fetch("https://ownews.com.br/api/home-selecao", { signal: AbortSignal.timeout(6000) });
    const sel = r.ok ? await r.json() : null;
    const n = sel ? (sel.hero ? 1 : 0) + (sel.laterais || []).length : 0;
    portalHome = { itens_no_destaque: n, materias_24h_no_banco: ultimas24h.length,
      alerta: ultimas24h.length > 0 && !(sel && sel.hero) ? 'BUG DE APRESENTAÇÃO: há matéria de até 24 h no banco e a Home não montou o destaque' : null };
  } catch (e) { portalHome = { erro: String(e && e.message || e).slice(0, 80) }; }
  return {
    ok: true,
    estado,
    portal_home: portalHome,
    home_stale: homeStale,
    last_collected_article_at: lastCollectedAt,
    horas_desde_ultima_coleta: Math.round(horasDesdeUltima * 10) / 10,
    articles_last_6h: ultimas6h.length,
    articles_last_12h: ultimas12h.length,
    articles_last_24h: ultimas24h.length,
    articles_last_48h: ultimas48h.length,
    home_oldest_article_hours: homeOldestHours,
    home_articles_24h: ultimas24h.length,
    last_article_published_at: lastCollectedAt,
    last_discovery_run: execucaoKV ? execucaoKV.inicio : null,
    HOME_FRESHNESS: homeFreshness,
    HOME_VISIBLE_ARTICLES_OVER_24H: 0,
    SOURCE_COVERAGE: sourceCoverage,
    sources_active_24h: fontesAtivas24h,
    automacao,
    fontes: classificarSaudeFontes(execucaoKV),
    monitor_fontes: await obterMonitorFontes(env),
    telegram: telegramStatus,
    offvoos: offvoosStatus,
    mercado: mercadoStatus,
    aeroportos_meteo: await avaliarAeroportosMeteo(env),
    radar: await avaliarRadarOffshore(),
    imagens,
    traducao,
    jobs_open: null,
    jobs_talent_pool: null,
    jobs_suspect: null,
    jobs_closed_24h: null,
    jobs_last_run: null,
    jobs_sources_ok: [],
    jobs_sources_error: [],
    jobs_blocked: "Tabela jobs dedicada ausente; migration DDL preparada em docs/MIGRATION-JOBS-TABLE.sql.",
    agenda_scan: await obterAgendaScan(env),
    revisao_pendente: await contarArtigosEmRevisao(env),
    buddy_cobertura: await obterBuddyCobertura(env),
    gate_editorial: gateStats,
    deferred_tecnico: tecPend,
    saude_editorial: calcularSaudeEditorial({ agora, artigos, gate: gateStats, automacao, tecnicas: tecPend })
  };
}

/* ==== SAÚDE EDITORIAL (Live Newsroom, 2026-10-20) ====
   Semáforo da redação para o Command Center, calculado na leitura do
   /saude (zero escrita). Usa: artigos publicados (7d), acumulador do gate
   (já gravado 1x por rodada) e a última execução.
   VERMELHO: 12h+ sem matéria OWNews com fontes trazendo pauta (silêncio
     anormal) ou redator indisponível (cota/erro) há 6h+.
   AMARELO: 6h+ sem publicar, aprovação baixa (< 25% com 4+ avaliadas) ou
     fonte com erro.
   VERDE: publicação recente e pipeline sem falha. */
const BRT_OFFSET_MS = 3 * 3600000;
function calcularSaudeEditorial({ agora, artigos, gate, automacao, tecnicas }) {
  const proprias = (artigos || []).filter((a) => a.buddy_source === 'ownews');
  const horas = (a) => (agora - new Date(a.published_at).getTime()) / 3600000;
  // Silêncio do pipeline = última GRAVAÇÃO OWNews (created_at), não a data da
  // fonte: uma pauta de ontem publicada agora é publicação de agora.
  const ultima = proprias.slice().sort((a, b) => new Date(b.created_at || b.published_at) - new Date(a.created_at || a.published_at))[0] || null;
  const maisNova = proprias[0] || null;
  const idadeUltima = ultima ? Math.round((agora - new Date(ultima.created_at || ultima.published_at).getTime()) / 360000) / 10 : null;
  const inicioHojeBRT = Math.floor((agora - BRT_OFFSET_MS) / 86400000) * 86400000 + BRT_OFFSET_MS;
  // Latência fonte → OWNews: created_at (gravação) - published_at (fonte).
  // published_at é a data da FONTE; a publicação no OWNews é created_at.
  const horasOW = (a) => (agora - new Date(a.created_at || a.published_at).getTime()) / 3600000;
  const latencias = (lista) => lista.filter((a) => a.created_at)
    .map((a) => (new Date(a.created_at).getTime() - new Date(a.published_at).getTime()) / 3600000)
    .filter((h) => Number.isFinite(h) && h >= 0).sort((x, y) => x - y);
  const pct = (arr, p) => arr.length ? Math.round(arr[Math.min(arr.length - 1, Math.floor(arr.length * p))] * 10) / 10 : null;
  const lat = latencias(proprias.filter((a) => horasOW(a) <= 7 * 24));
  const lat24 = latencias(proprias.filter((a) => horasOW(a) <= 24));
  const mediana = pct(lat, 0.5);
  const g24 = (gate && gate['24h']) || {};
  const ia = (gate && gate.ia) || {};
  const iaFalhaRecente = ia.ultima_falha && (!ia.ultima_resposta || ia.ultima_falha > ia.ultima_resposta);
  const iaCota = iaFalhaRecente && /4006|daily free allocation|neurons/i.test(String(ia.ultima_falha_motivo || ''));
  const horasIaFalha = iaFalhaRecente ? (agora - new Date(ia.ultima_falha).getTime()) / 3600000 : 0;
  const pautas24h = (g24.ia_avaliadas || 0) + (g24.barradas_memoria || 0) + (g24.editorial_incomplete || 0);
  const fontesErro = (automacao && automacao.fontes_com_erro) || [];
  const motivos = [];
  let status = 'VERDE';
  const semPublicar = idadeUltima === null ? Infinity : idadeUltima;
  // Watchdog (P0 31/10): silêncio sozinho não é falha. Travado = sem publicar
  // com pauta nova parada por motivo técnico (janela de 6 h).
  const janela6 = (gate && gate.janelas && gate.janelas['6h']) || g24;
  const pipeline = diagnosticarPipeline({ horasSemPublicar: semPublicar, janela: janela6, fontesComErro: [...new Set([...(janela6.fontes_com_erro || []), ...fontesErro])] });
  const rotuloSilencio = idadeUltima === null ? 'nenhuma matéria em 7 dias' : Math.round(semPublicar) + 'h sem publicar';
  if (pipeline.estado === 'gravacao_falhando') { status = 'VERMELHO'; motivos.push('GRAVAÇÃO FALHANDO: ' + pipeline.motivos.join('; ')); }
  if (pipeline.estado === 'editorial_pipeline_stalled') { status = 'VERMELHO'; motivos.push('pipeline travado (editorial_pipeline_stalled): ' + rotuloSilencio + ' — ' + pipeline.motivos.join('; ')); }
  else if (semPublicar >= 12 && pipeline.estado === 'gate_reprovando_tudo') { status = 'VERMELHO'; motivos.push('gate reprovando todas as pautas novas: ' + rotuloSilencio); }
  // 09/11/2026 — ESTRANGULAMENTO: o collector roda, as fontes trazem pauta, e nada sai. Limite tirado do
  // histórico (antes de 03/11: 95% dos intervalos < 14,6 h; maior em dia útil 20,1 h; fim de semana até 47 h).
  // Não publica nada nem baixa régua — só torna visível. 06–09/11 ficou 71,6 h só em AMARELO.
  const diaBrt = (ms) => new Date(ms - 3 * 3600000).getUTCDay();
  const limiteSilencioH = [diaBrt(agora), diaBrt(agora - 86400000)].some((d) => d === 0 || d === 6) ? 48 : 20;
  const pautasChegando = (g24.ia_avaliadas || 0) >= 5 || (g24.internacional_rotina || 0) >= 20;
  if (status !== 'VERMELHO' && semPublicar > limiteSilencioH && pautasChegando) {
    status = 'VERMELHO'; pipeline.estado = 'estrangulamento_editorial';
    motivos.push('POSSÍVEL ESTRANGULAMENTO EDITORIAL: ' + rotuloSilencio + ' (limite ' + limiteSilencioH + ' h) com pauta chegando — ' + (g24.ia_avaliadas || 0) + ' avaliadas pela IA, ' + (g24.internacional_rotina || 0) + ' descartes de internacional, ' + (g24.barradas_memoria || 0) + ' barradas pela memória em 24 h. Ver funil.');
  }
  // 21/11/2026: vazão baixa por DIAS não aparecia — publicava 2–4/dia (nunca 20 h parado), contra ~10/dia no fim de
  // outubro, e o painel ficava verde. Com pauta chegando (IA avaliando ou internacional descartada em volume) e menos
  // de 21 publicações em 7 dias, é estrangulamento a investigar. Só alerta: não publica nem afrouxa nada.
  const g7 = (gate && gate['7d']) || {};
  if (status !== 'VERMELHO' && (g7.execucoes || 0) >= 200 && (g7.publicadas || 0) < 21 && ((g7.ia_avaliadas || 0) >= 50 || (g7.internacional_rotina || 0) >= 200)) {
    status = 'VERMELHO'; pipeline.estado = 'estrangulamento_editorial';
    motivos.push('POSSÍVEL ESTRANGULAMENTO EDITORIAL (7 dias): ' + (g7.publicadas || 0) + ' publicadas, ' + (g7.ia_avaliadas || 0) + ' avaliadas pela IA (' + (g7.taxa_aprovacao_ia == null ? '?' : g7.taxa_aprovacao_ia) + '% aprovadas), ' + (g7.internacional_rotina || 0) + ' descartes de internacional. Ver funil.');
  }
  if (iaFalhaRecente && (iaCota || horasIaFalha >= 6)) { status = 'VERMELHO'; motivos.push(iaCota ? 'redator sem cota de Workers AI (volta 00:00 UTC)' : 'redator com falha técnica'); }
  if (status !== 'VERMELHO') {
    // 16/11/2026: collector rodando, fontes lendo e pauta reprovada por relevância/qualidade = período sem pauta
    // publicável, não falha. Fica VERDE com o motivo à vista; falha real continua VERMELHA (acima).
    if (semPublicar >= 6 && pipeline.estado === 'silencio_editorial') motivos.push('SAUDÁVEL — SEM NOVA PAUTA PUBLICÁVEL: ' + rotuloSilencio + ' (silêncio editorial: ' + pipeline.motivos[pipeline.motivos.length - 1] + ')');
    else if (semPublicar >= 6) { status = 'AMARELO'; motivos.push(rotuloSilencio); }
    // Taxa null = ainda sem amostra com o contador de aprovadas (não é 0%).
    const amostraTaxa = g24.ia_avaliadas_amostra_taxa === undefined ? (g24.ia_avaliadas || 0) : g24.ia_avaliadas_amostra_taxa;
    if (amostraTaxa >= 4 && Number.isFinite(g24.taxa_aprovacao_ia) && g24.taxa_aprovacao_ia < 25) { status = 'AMARELO'; motivos.push('aprovação baixa: ' + g24.taxa_aprovacao_ia + '% de ' + amostraTaxa); }
    if (fontesErro.length) { status = 'AMARELO'; motivos.push('fonte com erro: ' + fontesErro.join(', ')); }
    if (tecnicas && tecnicas.pendentes && tecnicas.mais_antiga_h >= 6) { status = 'AMARELO'; motivos.push(tecnicas.pendentes + ' pauta(s) em falha técnica há ' + Math.round(tecnicas.mais_antiga_h) + 'h'); }
    if (tecnicas && tecnicas.esgotadas_24h) { status = 'AMARELO'; motivos.push(tecnicas.esgotadas_24h + ' pauta(s) desistida(s) por falha técnica repetida em 24h'); }
  }
  // 06/12/2026: a Offshore Energy respondeu HTTP 429 em 100% das execuções por 8 dias e o painel ficou verde
  // ("sem pauta"). Fonte sem nenhum dado e com erro na janela inteira de 24 h é alerta, não silêncio editorial.
  const errosFonte24 = g24.ultimo_erro_fonte || {};
  const semDados24 = Object.keys(errosFonte24).filter((f) => !(g24.fontes || {})[f] && !/^DESATIVADO/.test(String((errosFonte24[f] || {}).erro || '')));
  if (semDados24.length) {
    if (status === 'VERDE') status = 'AMARELO';
    motivos.push('FONTE SEM DADOS EM 24 h: ' + semDados24.map((f) => f + ' (' + String(errosFonte24[f].erro || '').slice(-40) + ')').join(', '));
  }
  const mix = diagnosticarMix(artigos, agora);
  if (mix.estado !== 'ok' && status === 'VERDE') { status = 'AMARELO'; }
  if (mix.estado !== 'ok') motivos.push('MIX EDITORIAL DEGRADADO: ' + mix.motivos.join('; '));
  return {
    status,
    motivos,
    pipeline,
    mix,
    deferred_tecnico: tecnicas || null,
    silencio_alerta: status === 'VERMELHO' && semPublicar >= 12,
    idade_ultima_publicacao_h: idadeUltima,
    ultima_publicacao: ultima ? (ultima.created_at || ultima.published_at) : null,
    idade_noticia_mais_nova_h: maisNova ? Math.round(horas(maisNova) * 10) / 10 : null,
    publicadas_24h: proprias.filter((a) => horasOW(a) <= 24).length,
    publicadas_24h_fonte_24h: proprias.filter((a) => horas(a) <= 24).length,
    publicadas_hoje_brt: proprias.filter((a) => new Date(a.created_at || a.published_at).getTime() >= inicioHojeBRT).length,
    latencia_mediana_h_7d: mediana,
    latencia_fonte_ownews: { p50_24h: pct(lat24, 0.5), p90_24h: pct(lat24, 0.9), p50_7d: mediana, p90_7d: pct(lat, 0.9), amostras_24h: lat24.length },
    recuperacoes_24h: g24.recuperacoes || 0,
    recuperadas_24h: g24.recuperadas || 0,
    ia_avaliadas_24h: g24.ia_avaliadas || 0,
    aprovadas_24h: g24.publicadas || 0,
    aprovadas_2a_24h: g24.aprovadas_2a || 0,
    reprovadas_corrigiveis_24h: g24.reprovadas_corrigiveis || 0,
    reprovadas_definitivas_24h: g24.reprovadas_definitivas || 0,
    barradas_memoria_24h: g24.barradas_memoria || 0,
    taxa_aprovacao_ia_24h: g24.taxa_aprovacao_ia === undefined ? null : g24.taxa_aprovacao_ia,
    ia_status: iaCota ? 'cota_esgotada' : iaFalhaRecente ? 'falha' : ia.ultima_resposta ? 'ok' : 'sem_dado',
    fontes_com_erro: fontesErro
  };
}

async function obterBuddyCobertura(env) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return null;
  try {
    const d7  = new Date(Date.now() - 7 * 86400000).toISOString();
    const d1  = new Date(Date.now() - 86400000).toISOString();
    const [resp7d, resp24h] = await Promise.all([
      fetch(`${env.SUPABASE_URL}/rest/v1/articles?select=buddy_summary,why_it_matters&status=eq.published&published_at=gte.${encodeURIComponent(d7)}&limit=200`, { headers: supabaseHeaders(env) }),
      fetch(`${env.SUPABASE_URL}/rest/v1/articles?select=buddy_summary,why_it_matters&status=eq.published&published_at=gte.${encodeURIComponent(d1)}&limit=100`, { headers: supabaseHeaders(env) })
    ]);
    if (!resp7d.ok) return null;
    const arr = await resp7d.json();
    const arr24h = resp24h.ok ? await resp24h.json() : [];
    const calc = (a) => {
      if (!a.length) return { total: 0, ambos_validos: 0, com_buddy: 0, com_impacto: 0, pct_ambos: 0, pct_buddy: 0, pct_impacto: 0, sem_ambos: 0 };
      const comBuddy   = a.filter(x => x.buddy_summary  && x.buddy_summary.length  > 30).length;
      const comImpacto = a.filter(x => x.why_it_matters && x.why_it_matters.length > 30).length;
      const ambos      = a.filter(x => x.buddy_summary  && x.buddy_summary.length  > 30 &&
                                       x.why_it_matters && x.why_it_matters.length > 30).length;
      return {
        total: a.length, ambos_validos: ambos, com_buddy: comBuddy, com_impacto: comImpacto,
        sem_ambos: a.length - ambos,
        pct_ambos:   Math.round(ambos / a.length * 100),
        pct_buddy:   Math.round(comBuddy / a.length * 100),
        pct_impacto: Math.round(comImpacto / a.length * 100)
      };
    };
    const r7d  = calc(arr);
    const r24h = calc(arr24h);
    return { ...r7d, '24h': r24h };
  } catch { return null; }
}

async function acumularGateEditorial(env, resultados, orcamento) {
  if (!env.SAUDE_KV || !resultados) return;
  try {
    const raw = await env.SAUDE_KV.get('gate_acum', 'json');
    const acum = Array.isArray(raw) ? raw : [];
    const agora = Date.now();
    const entrada = { ts: agora, fontes: {} };
    if (orcamento) entrada.orc = { u: orcamento.usados, a: orcamento.adiadas, fa: (orcamento.fontesAdiadas || []).length };
    for (const [nome, r] of Object.entries(resultados)) {
      // Fonte desligada de propósito (DESATIVADO_*) não é falha técnica da janela.
      if (r && r.ok === false && /^DESATIVADO/.test(String(r.erro))) continue;
      if (r && r.ok === false) { (entrada.fontes_erro = entrada.fontes_erro || []).push(nome); (entrada.fontes_erro_msg = entrada.fontes_erro_msg || {})[nome] = String(r.erro || '').slice(0, 140); if (/subrequest/i.test(String(r.erro))) entrada.ia_erro = String(r.erro).slice(0, 120); continue; }
      if (!r) continue;
      const p = r.inseridas || 0;
      const ei = r.editorial_incomplete || 0;
      const cs = r.content_summary_count || 0;
      const motivos = {};
      for (const item of r.noticias || []) {
        if (item.status === 'editorial_incomplete') {
          const m = item.motivo || 'desconhecido';
          motivos[m] = (motivos[m] || 0) + 1;
        }
      }
      // Live Newsroom: funil real (IA avaliou x aprovou de 1ª/2ª x reprovou
      // corrigível/definitiva x barrada pela memória x pauta antiga).
      const rr = motivos.reprovada_recente || 0;
      const funil = { ia: r.ia_avaliadas || 0, ap: r.ia_aprovadas || 0, a2: r.aprovadas_2a || 0, rc: r.rep_corrigivel || 0, rd: r.rep_definitiva || 0, rr, ant: r.antigas || 0, rec: r.recuperacoes || 0, rok: r.recuperadas || 0,
        // P0 31/10: o que parou por motivo TÉCNICO (não editorial).
        tec: r.tecnicas || 0, tad: r.adiadas_tecnico || 0, orc: r.adiadas_orcamento || 0, ie: r.insercao_falhou || 0, ret: r.retidas || 0,
        // 03/11: seleção editorial (rotina internacional descartada) e classe das publicadas.
        rot: r.internacional_rotina || 0, cA: r.classe_A || 0, cB: r.classe_B || 0, cC: r.classe_C || 0, cD: r.classe_D || 0,
        sim: r.sem_imagem || 0, imr: r.imagem_recusada || 0,
        // Pipeline v2: valor editorial das publicadas e contexto que a matéria realmente usou.
        vH: (r.valor || {}).HIGH || 0, vM: (r.valor || {}).MEDIUM || 0, vL: (r.valor || {}).LOW || 0, xr: r.ctx_radar || 0, xh: r.ctx_historico || 0, xp: r.ctx_primaria || 0,
        // Barreira de fidelidade à fonte (P0 03/11).
        fP: r.fid_pass || 0, fW: r.fid_warn || 0, fB: r.fid_block || 0, fE: r.fid_erro || 0, fR: r.fid_regeneradas || 0 };
      if (p || ei || funil.ant || funil.tec || funil.tad || funil.orc || funil.ret || funil.rot || funil.fB || funil.fE) entrada.fontes[nome] = Object.assign({ p, ei, cs, motivos }, funil);
      for (const item of r.noticias || []) {
        if (item.status === 'inserida' || ['fora_escopo', 'sem_buddy_valido', 'titulo_invalido'].includes(item.motivo)) entrada.ia_ok = true;
        if (item.motivo === 'ia_indisponivel') entrada.ia_erro = String((item.motivos_ia || [])[0] || 'ia_indisponivel').slice(0, 120);
      }
    }
    const teveDados = Object.keys(entrada.fontes).length > 0 || !!entrada.fontes_erro;
    if (teveDados) acum.push(entrada);
    const limite = agora - 7 * 86400000;
    const final = acum.filter(e => e.ts >= limite).slice(-500);
    // Só escreve se houve dados novos OU se a poda removeu entradas antigas.
    // Ciclos sem artigos editoriais (ex: madrugada, fontes sem novidade)
    // não geram PUT — economiza ~15-20 writes/dia no SAUDE_KV.
    // KV Budget 2.1: a poda sozinha era verdadeira quase todo ciclo (a
    // entrada mais antiga sai da janela de 7d a cada hora) — agora só grava
    // com dado novo; a poda acontece junto da próxima gravação real.
    if (teveDados) {
      await env.SAUDE_KV.put('gate_acum', JSON.stringify(final), { expirationTtl: 8 * 86400 });
    }
  } catch { /* observabilidade nunca pode quebrar o coletor */ }
}

async function obterGateEditorialStats(env) {
  if (!env.SAUDE_KV) return null;
  try {
    const acum = (await env.SAUDE_KV.get('gate_acum', 'json') || []).filter((e) => e && e.ts >= Date.now() - 7 * 86400000);
    const agora = Date.now();
    function agregar(entradas) {
      const fontes = {};
      const funil = { ia: 0, ap: 0, a2: 0, rc: 0, rd: 0, rr: 0, ant: 0, rec: 0, rok: 0, tec: 0, tad: 0, orc: 0, ie: 0, ret: 0, rot: 0, cA: 0, cB: 0, cC: 0, cD: 0, sim: 0, imr: 0, vH: 0, vM: 0, vL: 0, xr: 0, xh: 0, xp: 0, fP: 0, fW: 0, fB: 0, fE: 0, fR: 0 };
      let execucoes = 0, orcUsadoMax = 0, orcAtingido = 0, fontesAdiadas = 0;
      const fontesErro = new Set();
      const ultimoErroFonte = {};
      let totalP = 0, totalEI = 0, iaComAp = 0;
      const motivos = {};
      for (const e of entradas) {
        execucoes++;
        if (e.orc && e.orc.u > orcUsadoMax) orcUsadoMax = e.orc.u;
        if (e.orc && (e.orc.a || e.orc.fa)) orcAtingido++;
        if (e.orc && e.orc.fa) fontesAdiadas += e.orc.fa;
        for (const n of e.fontes_erro || []) fontesErro.add(n);
        // 05/11: o motivo, não só o nome (EPE "com erro" sem dizer qual) — vale o mais recente.
        for (const [n, m] of Object.entries(e.fontes_erro_msg || {})) if (!ultimoErroFonte[n] || e.ts > ultimoErroFonte[n].em) ultimoErroFonte[n] = { erro: m, em: e.ts };
        for (const [nome, f] of Object.entries(e.fontes || {})) {
          if (!fontes[nome]) fontes[nome] = { p: 0, ei: 0, cs: 0, motivos: {} };
          for (const k of ['ia', 'ap', 'a2', 'rc', 'rd', 'rr', 'ant', 'rec', 'rok', 'tec', 'tad', 'orc', 'ie', 'ret', 'rot', 'cA', 'cB', 'cC', 'cD', 'sim', 'imr', 'vH', 'vM', 'vL', 'xr', 'xh', 'xp', 'fP', 'fW', 'fB', 'fE', 'fR']) { fontes[nome][k] = (fontes[nome][k] || 0) + (f[k] || 0); funil[k] += f[k] || 0; }
          if (f.ap !== undefined) iaComAp += f.ia || 0;
          fontes[nome].p += f.p || 0;
          fontes[nome].ei += f.ei || 0;
          fontes[nome].cs += f.cs || 0;
          totalP += f.p || 0;
          totalEI += f.ei || 0;
          for (const [m, n] of Object.entries(f.motivos || {})) {
            motivos[m] = (motivos[m] || 0) + n;
            fontes[nome].motivos[m] = (fontes[nome].motivos[m] || 0) + n;
          }
        }
      }
      const total = totalP + totalEI;
      return {
        publicadas: totalP,
        editorial_incomplete: totalEI,
        taxa_publicacao: total ? Math.round(totalP / total * 100) : null,
        // Taxa real do redator+gate: aprovadas / pautas que a IA avaliou
        // (sem contar a memória de reprovação, que repete a cada ciclo).
        ia_avaliadas: funil.ia,
        aprovadas_2a: funil.a2,
        reprovadas_corrigiveis: funil.rc,
        reprovadas_definitivas: funil.rd,
        barradas_memoria: funil.rr,
        pautas_antigas: funil.ant,
        // Só entradas com o contador "ap" (antes ele não existia e a taxa
        // passava de 100%: publicadas não-IA divididas por avaliadas pela IA).
        ia_aprovadas: funil.ap,
        ia_avaliadas_amostra_taxa: iaComAp,
        taxa_aprovacao_ia: iaComAp ? Math.round(funil.ap / iaComAp * 100) : null,
        recuperacoes: funil.rec,
        recuperadas: funil.rok,
        // P0 31/10 — parte técnica do funil (nunca é reprovação editorial).
        tecnicas: funil.tec,
        adiadas_tecnico: funil.tad,
        adiadas_orcamento: funil.orc,
        insercao_falhou: funil.ie,
        retidas_revisao: funil.ret,
        internacional_rotina: funil.rot,
        publicadas_classe: { A: funil.cA, B: funil.cB, C: funil.cC, D_duplicada: funil.cD },
        publicadas_sem_imagem_propria: funil.sim,
        imagens_recusadas: funil.imr,
        valor_editorial: { HIGH: funil.vH, MEDIUM: funil.vM, LOW_fora_do_indice: funil.vL },
        contexto_usado: { radar: funil.xr, historico_ownews: funil.xh, documento_primario: funil.xp },
        fidelidade_fonte: { pass: funil.fP, warn: funil.fW, block: funil.fB, verificador_falhou: funil.fE, regeneradas: funil.fR },
        execucoes,
        orcamento_max_usado: orcUsadoMax || null,
        orcamento_limite: ORC_LIMITE,
        execucoes_orcamento_atingido: orcAtingido,
        fontes_adiadas_orcamento: fontesAdiadas,
        fontes_com_erro: [...fontesErro],
        ultimo_erro_fonte: Object.fromEntries(Object.entries(ultimoErroFonte).map(([n, v]) => [n, { erro: v.erro, em: new Date(v.em).toISOString() }])),
        motivos,
        fontes
      };
    }
    const e24h = acum.filter(e => e.ts >= agora - 86400000);
    const e7d  = acum.filter(e => e.ts >= agora - 7 * 86400000);
    // Workers AI não expõe a cota restante ao binding: o painel mostra só o
    // que o acumulador comprova (última resposta e última falha da IA).
    const ultima = (f) => acum.filter(f).reduce((a, e) => (!a || e.ts > a.ts ? e : a), null);
    const iaOk = ultima((e) => e.ia_ok), iaErro = ultima((e) => e.ia_erro);
    // Funil por janela: onde o fluxo deixa de produzir (1h…24h).
    const janelas = {};
    for (const h of [1, 3, 6, 12, 24]) janelas[h + 'h'] = agregar(acum.filter((e) => e.ts >= agora - h * 3600000));
    return {
      '24h': agregar(e24h),
      '7d':  agregar(e7d),
      janelas,
      entradas_total: acum.length,
      ia: {
        ultima_resposta: iaOk ? new Date(iaOk.ts).toISOString() : null,
        ultima_falha: iaErro ? new Date(iaErro.ts).toISOString() : null,
        ultima_falha_motivo: iaErro ? iaErro.ia_erro : null
      }
    };
  } catch { return null; }
}

// Stale guard (2026-09-19, Missão Contínua — Home precisa parecer viva):
// só a idade real da Hero (a notícia publicada mais nova) importa aqui,
// não a data de coleta. Usada pelo EditorialPoller pra decidir se vale a
// pena rodar uma varredura extra fora do turno normal da rotação A/B/C/D.
// ---------------------------------------------------------------
// Agenda Offshore — Crawler de Verificação (Agenda 1.3, 2026-09-29)
// Roda no alarm() do EditorialPoller, 1x/dia (throttle 23h via SAUDE_KV).
// Verifica datas de eventos conhecidos nas fontes oficiais + detecta novos
// candidatos. Resultados salvos em KV → expostos no /saude → CC Editorial.
// ---------------------------------------------------------------

const AGENDA_CRAWLER_FONTES = [
  {
    id: 'otcnet', nome: 'OTC Events (otcnet.org)',
    url: 'https://www.otcnet.org/',
    eventos: [
      { slug: 'otc-2027', padroes: ['3–5 May', '3-5 May', 'May 2027', 'NRG Park'] },
      { slug: 'otc-brasil-2027', padroes: ['October 26', 'Rio de Janeiro', 'Oct 26'] }
    ],
    detectarNovos: true
  },
  {
    id: 'adipec', nome: 'ADIPEC (adipec.com)',
    url: 'https://www.adipec.com/',
    eventos: [
      { slug: 'adipec-2026', padroes: ['November 2', '2 November', '2-5 November', '2 – 5 November', 'ADNEC'] }
    ],
    detectarNovos: false
  },
  {
    id: 'riopipeline', nome: 'Rio Pipeline (riopipeline.com.br)',
    url: 'https://www.riopipeline.com.br/',
    eventos: [
      { slug: 'rio-pipeline-2027', padroes: ['14', 'SETEMBRO', 'September', '2027'] }
    ],
    detectarNovos: false
  },
  {
    id: 'offshoreeurope', nome: 'SPE Offshore Europe (offshore-europe.co.uk)',
    url: 'https://www.offshore-europe.co.uk/en-gb.html',
    eventos: [
      { slug: 'spe-offshore-europe-2027', padroes: ['7-9 September', '7–9 September', 'September 2027', 'P&J Live'] }
    ],
    detectarNovos: false
  },
  {
    id: 'osea', nome: 'OSEA (osea-asia.com)',
    url: 'https://www.osea-asia.com/',
    eventos: [
      { slug: 'osea-2027', padroes: ['13', '15 April', 'April 2027', 'Marina Bay'] }
    ],
    detectarNovos: false
  }
];

async function agendaEscanearFontes(env) {
  if (!env.SAUDE_KV) return null;

  // Throttle: at most once per 23 hours
  const THROTTLE_KEY = 'agenda_scan_ultima';
  const RESULT_KEY = 'agenda_scan_resultado';
  try {
    const ultima = await env.SAUDE_KV.get(THROTTLE_KEY);
    if (ultima) {
      const diff = Date.now() - parseInt(ultima, 10);
      if (diff < 23 * 3600 * 1000) return null;
    }
  } catch {}

  const scanTs = Date.now();
  const resultados = [];

  for (const fonte of AGENDA_CRAWLER_FONTES) {
    const res = {
      id: fonte.id,
      nome: fonte.nome,
      status: 'OK',
      verificados: [],
      novosCandidatos: [],
      erros: []
    };

    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8000);
      let r;
      try {
        r = await fetch(fonte.url, {
          headers: { 'User-Agent': 'OWNewsBot/1.0 (+https://ownews.com.br)' },
          signal: ctrl.signal
        });
      } finally {
        clearTimeout(timer);
      }

      if (!r.ok) {
        res.status = r.status === 403 ? 'BLOQUEADA' : r.status === 404 ? 'NAO_ENCONTRADA' : 'ERRO_HTTP';
        res.erros.push('HTTP ' + r.status);
      } else {
        const html = await r.text();
        // Strip tags for text matching; keep original for new-event regex
        const texto = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

        for (const ev of (fonte.eventos || [])) {
          const encontrou = ev.padroes.some(p => texto.includes(p));
          res.verificados.push({ slug: ev.slug, status: encontrou ? 'CONFIRMADO' : 'NAO_ENCONTRADO' });
        }

        // OTCnet: detect upcoming OTC events not yet in AGENDA_EVENTOS
        if (fonte.detectarNovos) {
          // Pattern: "OTC Asia" followed by year or month-day-year
          const otcAsiaRe = /OTC\s+Asia[^.]*?(\d{4})/gi;
          const dateRe = /(?:March|April|May)\s+\d{1,2}[–\-]\d{1,2},?\s+(\d{4})/gi;
          let m;
          const candidatos = new Set();
          while ((m = otcAsiaRe.exec(texto)) !== null) {
            const ano = parseInt(m[1], 10);
            if (ano >= new Date().getFullYear()) candidatos.add('OTC Asia ' + ano);
          }
          // Extract date context
          let dataCtx = null;
          const dm = dateRe.exec(texto);
          if (dm) dataCtx = dm[0];
          for (const c of candidatos) {
            res.novosCandidatos.push({ nome: c, dataContexto: dataCtx, requerValidacao: true });
          }
        }
      }
    } catch (e) {
      res.status = e.name === 'AbortError' ? 'TIMEOUT' : 'ERRO';
      res.erros.push(e.name === 'AbortError' ? 'Timeout 8s' : String(e.message).slice(0, 120));
    }

    resultados.push(res);
  }

  const resultado = {
    timestamp: new Date(scanTs).toISOString(),
    fontesOK: resultados.filter(r => r.status === 'OK').length,
    fontesErro: resultados.filter(r => r.status !== 'OK').length,
    eventosConfirmados: resultados.reduce((s, r) => s + r.verificados.filter(v => v.status === 'CONFIRMADO').length, 0),
    eventosSemConfirmacao: resultados.reduce((s, r) => s + r.verificados.filter(v => v.status === 'NAO_ENCONTRADO').length, 0),
    novosCandidatos: resultados.reduce((s, r) => s + r.novosCandidatos.length, 0),
    fontes: resultados
  };

  try {
    await env.SAUDE_KV.put(THROTTLE_KEY, String(scanTs));
    await env.SAUDE_KV.put(RESULT_KEY, JSON.stringify(resultado), { expirationTtl: 7 * 24 * 3600 });
  } catch {}

  return resultado;
}

async function obterAgendaScan(env) {
  if (!env.SAUDE_KV) return null;
  try {
    return await env.SAUDE_KV.get('agenda_scan_resultado', 'json');
  } catch {
    return null;
  }
}

async function horasDesdeUltimaPublicacao(env) {
  const endpoint =
    `${env.SUPABASE_URL}/rest/v1/articles` +
    `?select=published_at&status=eq.published&order=published_at.desc&limit=1`;
  const resposta = await fetch(endpoint, { headers: supabaseHeaders(env) });
  if (!resposta.ok) return null;
  const linhas = await resposta.json();
  if (!linhas.length) return null;
  return (Date.now() - new Date(linhas[0].published_at).getTime()) / 3600000;
}

async function buscarTitulosRecentes(env, dias) {
  const desde = new Date(Date.now() - dias * 86400000).toISOString();
  const endpoint =
    `${env.SUPABASE_URL}/rest/v1/articles` +
    `?select=id,title,image_credit,original_url,buddy_summary,buddy_source,content&status=eq.published&published_at=gte.${encodeURIComponent(desde)}`;

  const resposta = await fetch(endpoint, { headers: supabaseHeaders(env) });
  if (!resposta.ok) return [];
  return await resposta.json();
}

// Corrigido em 2026-09-19 (Missão Growth Engine, P2 — News Engine/event
// clustering): até então só as fontes "novas" (PPSA/EPE/MME-depois-
// movido/Marinha/ANTAQ/IBAMA/PetroNotícias/Transocean/SBM Offshore)
// passavam por dedupe entre fontes — ANP/Petrobras/MME (grupo original)
// chamavam processarNoticias() direto, sem checar se OUTRA fonte já
// tinha publicado o mesmo acontecimento nos últimos 5 dias. Gap real:
// nada impedia ANP e Petrobras noticiarem o mesmo leilão/contrato como 2
// artigos. Agora TODAS as 11 fontes passam por aqui — dedupe por
// similaridade de título (Jaccard, ver similaridadeTitulos) é uniforme
// pro pipeline inteiro, exatamente "uma URL OWNews por acontecimento
// principal" pedido na missão.
/* Achado real em 2026-09-19 (caso Starnav Elektra): Petrobras e Agência
   Brasil noticiaram o MESMO evento (christening do navio, tripulação
   feminina) com títulos completamente diferentes na forma — similaridade
   Jaccard de só 0.214 (compartilham "petrobras"/"primeiro"/"navio", mas
   cada headline tem sua própria redação) — abaixo do limiar geral de
   0.55, os dois foram publicados como artigos separados. Testado contra
   4 pares de matérias REALMENTE diferentes da mesma dupla de fontes
   (Petrobras/ANP entre si) pra calibrar sem risco de fundir stories
   diferentes por engano: todas ficaram abaixo de 0.09, com folga segura
   até este limiar mais baixo. Aplicado só quando a fonte NOVA é uma
   fonte de BACKUP/imprensa (fonte_primaria:false no registro) — o caso
   que mais importa é "fonte secundária repetindo o que uma fonte
   primária já publicou", não duas fontes primárias entre si (essas
   ficam no limiar mais conservador de sempre). */
// Estendido em 2026-09-19 (achado ao vivo, mesmo dia): PetroNotícias
// reescreveu o MESMO evento Starnav Elektra ("PETROBRAS BATIZA STARNAV
// ELEKTRA, PRIMEIRA EMBARCAÇÃO DO PROGRAMA MAR ABERTO") 16 minutos depois
// da Petrobras — similaridade Jaccard de exatamente 0.2, o mesmo score do
// caso Agência Brasil, escapando do limiar geral por pouco. Calibrado
// contra 4 pares de manchetes REALMENTE diferentes do próprio
// PetroNotícias (incluindo duas do mesmo evento ROGe 2026, editorialmente
// parecidas entre si) — todas ficaram entre 0.000 e 0.083, com folga
// segura até 0.2. Risco de over-merge avaliado como baixo o bastante pra
// estender o escopo que antes era só "Agência Brasil".
const FONTES_DEDUPE_SENSIVEL = new Set(["Agência Brasil", "PetroNotícias"]);
const LIMIAR_SIMILARIDADE_DUPLICATA_FONTE_SECUNDARIA = 0.2;

/* ── IDIOMA / TRADUÇÃO ────────────────────────────────────────────────────────
   Fontes internacionais (Offshore Energy, Marine Technology News, Transocean,
   SBM Offshore) publicam em inglês. Todo conteúdo público do OWNews deve ser
   PT-BR. Fluxo: precisaTraduzir (idiomaTexto) → traduzir → conferir que
   saiu PT → barreira final campoPublicoEmIngles antes de gravar.
   Título sem tradução válida → artigo bloqueado; resumo sem tradução → vazio.
   Custo: ~130-200 neurons/tradução via @cf/meta/m2m100-1.2b; mínimo 10K
   neurons/dia free-tier Cloudflare. */

const FONTES_IDIOMA_EN = new Set([
  "Offshore Energy", "Marine Technology News", "Transocean", "SBM Offshore", "OE Digital", "World Oil"
]);

/* Precisa traduzir? Fonte 100% em inglês: tudo que não for claramente PT
   (inclui "indefinido", ex.: "Electrical fault triggers rig intervention").
   Outras fontes: só o que for claramente inglês. */
function precisaTraduzir(texto, fonteEN) {
  if (!texto) return false;
  const i = idiomaTexto(texto);
  return fonteEN ? i !== 'pt' : i === 'en';
}

/* Campo público ainda em inglês (barreira final antes de gravar). null = tudo PT. */
function campoPublicoEmIngles(artigo) {
  for (const c of ['title', 'summary', 'buddy_summary', 'why_it_matters']) {
    if (textoEmIngles(artigo[c])) return c;
  }
  if (textoEmIngles(String(artigo.content || '').slice(0, 1500))) return 'content';
  return null;
}

async function traduzirTituloParaPT(env, titulo) {
  if (!env.AI) return null;
  try {
    const r = await env.AI.run("@cf/meta/m2m100-1.2b", {
      text: titulo,
      source_lang: "en",
      target_lang: "pt"
    });
    const trad = r && r.translated_text ? r.translated_text.trim() : null;
    // Rejeita se idêntico ao original (modelo retornou sem traduzir) ou vazio
    if (!trad || trad.toLowerCase() === titulo.toLowerCase()) return null;
    return trad;
  } catch {
    return null;
  }
}

async function traduzirResumoParaPT(env, resumo) {
  if (!env.AI || !resumo || resumo.length < 20) return null;
  try {
    const r = await env.AI.run("@cf/meta/m2m100-1.2b", {
      text: resumo.slice(0, 400),
      source_lang: "en",
      target_lang: "pt"
    });
    const trad = r && r.translated_text ? r.translated_text.trim() : null;
    return trad && trad.toLowerCase() !== resumo.toLowerCase() ? trad : null;
  } catch {
    return null;
  }
}

// Scoring server-side — espelho de pontuarDestaque() do frontend (producao-ownews-git).
// Calculado no momento da coleta e persistido em articles.editorial_score /
// articles.score_reason. O frontend continua recalculando on-the-fly para artigos
// ---------------------------------------------------------------
// Automação Editorial 2.0 — Classificador de Risco (2026-09-29)
// Determinístico: sem chamadas LLM. Fail-closed: excepção → SENSIVEL.
// Avalia título + resumo com normalização de diacríticos antes do match.
// ---------------------------------------------------------------

const RISCO_CONTEXTO_SEGURO = [
  /prevenc[a]?o\s+de\s+(acidente|morte|explosao|sinistro)/i,
  /historico\s+de\s+(acidente|morte|vitima|lesao)/i,
  /anal[i]?se\s+(estat[i]?stica|de\s+risco|de\s+dados|de\s+causa)/i,
  /semana\s+(nacional|estadual|mundial)\s+de/i,
  /dia\s+(nacional|internacional|mundial)\s+de/i,
  /simulac[a]?o\s+de\s+(emergencia|resgate|abandono|combate)/i,
  /treinamento\s+de\s+(seguranca|emergencia|resgate)/i,
  /reducao\s+(de\s+)?(acidentes|mortes|vitimas)/i,
  /\b(estatistica[s]?|indic[e]?[s]?|taxa[s]?)\s+(de\s+)?(acidente|lesao|morte)/i,
];

const RISCO_PADROES = [
  [/\b(trabalhadore?s?|operad[o]?re?s?|tripulante[s]?|marinheiro[s]?|mergulhad[o]?re?s?|tecnico[s]?|engenheiro[s]?|supervisor[e]?s?)\b.{0,80}\b(morr|falec|obito|fatalid|vitima\s*fatal)/is, 'FATALIDADE_TRABALHADOR'],
  [/\b(morr|falec|obito|morte[s]?\b|morto[s]?\b|vitima[s]?\s*fatal).{0,80}\b(trabalh|plataforma|sonda|fpso|navio|offshore|bordo)/is, 'FATALIDADE_OFFSHORE'],
  [/\b(tripulante[s]?|marinheiro[s]?|pescadore?s?|trabalhadore?s?|operad[o]?re?s?)\b.{0,80}\bdesaparec/is, 'DESAPARECIMENTO_PESSOA'],
  [/\bdesaparec.{0,60}\b(mar\b|bordo|plataforma|offshore|navio|alto\s*mar)/is, 'DESAPARECIMENTO_OFFSHORE'],
  [/\b\d+\s*(vitima[s]?|morto[s]?|falecido[s]?|morte[s]?)/is, 'VITIMAS_NUMERADAS'],
  [/\b(vitima[s]?\s+fatal|morte[s]?\s+confirm|morto[s]?\s+confirm|obito[s]?\s+confirm)/is, 'VITIMAS_CONFIRMADAS'],
  [/\b(acidente|explosao|incendio|naufragio|colisao)\b.{0,100}\b(vitima|morto|fatal|ferido.{0,15}grave|resgate.{0,20}vida)/is, 'ACIDENTE_COM_VITIMAS'],
  [/\bresgate.{0,60}\b(plataforma|offshore|fpso|sonda|navio|trabalhad)/is, 'RESGATE_OFFSHORE'],
  [/\b(evacuac[a]?o\s+(emergencial|urgente)|(evacuad[o]?[s]?|evacuac[a]?o).{0,40}(incendio|explosao|plataforma))/is, 'EVACUACAO_EMERGENCIA'],
  [/\b(preso|detido|investigado|indiciado|acusado)\b.{0,60}\b(engenheiro|gerente|diretor|executivo|funcionario|operad)/is, 'ACUSACAO_CRIMINAL_PESSOA'],
  [/\b(engenheiro|gerente|diretor|executivo|funcionario|operad\w*)\b.{0,60}\b(preso|detido|investigado|indiciado|acusado)/is, 'ACUSACAO_CRIMINAL_PESSOA'],
];

function classificarRiscoEditorial(artigo) {
  try {
    const raw = ((artigo.title || '') + ' ' + (artigo.summary || '')).toLowerCase();
    const texto = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    for (const re of RISCO_CONTEXTO_SEGURO) {
      if (re.test(texto)) return { nivel: 'NORMAL', motivo: null };
    }
    for (const [re, motivo] of RISCO_PADROES) {
      if (re.test(texto)) return { nivel: 'SENSIVEL', motivo };
    }
    return { nivel: 'NORMAL', motivo: null };
  } catch (e) {
    return { nivel: 'SENSIVEL', motivo: 'CLASSIFIER_ERROR' };
  }
}

// legados (editorial_score IS NULL) e para a ordenação por recência atual.
const AUTORIDADE_FONTE_SCORE = {
  PETROBRAS: 20, ANP: 20, PPSA: 16, EPE: 12, MME: 12, MARINHA: 8, IBAMA: 8
};
const PALAVRAS_IMPACTO_SCORE = [
  "descoberta","recorde","maior da história","maior de sua história",
  "aprovação","aprovada","aprovado","investimento","bilhões","bilhão",
  "leilão","arremata","contrato de longo prazo","recorde de produção",
  "topo de produção","greve","acidente","explosão","vazamento",
  "corte de produção","sanção","opep"
];
const PALAVRAS_OPERACOES_SCORE = [
  "plataforma","navio-plataforma","fpso","sonda","poço","poco","perfuração","perfuracao",
  "descomissionamento","pré-sal","pre-sal","margem equatorial","búzios","buzios","campo",
  "águas profundas","aguas profundas","uep","mero","tupi"
];
const PALAVRAS_MERCADO_SCORE = [
  "royalties","participação especial","participacao especial","licitação","licitacao",
  "leilão","leilao","concessão","concessao","oferta permanente","bloco","bacia",
  "gás natural","gas natural","eólica offshore","eolica offshore","exportação","exportacao",
  "hidrocarbonetos","gasoduto","mercado",
  "petróleo","petroleo","brent","wti","diesel","gasolina","combustível","combustivel","opep"
];
const IMAGEM_INVALIDA_SCORE = [/_layouts\/15\/images\//i, /spcommon\.png/i];

function calcularEditorialScore(artigo) {
  const agora = Date.now();
  const publishedAt = artigo.published_at || artigo.original_published_at;
  const horas = publishedAt
    ? (agora - new Date(publishedAt).getTime()) / 3600000
    : Infinity;

  let recencia = 0;
  if (Number.isFinite(horas)) {
    if (horas <= 6) recencia = 40;
    else if (horas <= 24) recencia = 30;
    else if (horas <= 48) recencia = 20;
    else if (horas <= 96) recencia = 10;
    else if (horas <= 168) recencia = 4;
  }

  const fonteUpper = (artigo.image_credit || '').toUpperCase();
  const autoridade = AUTORIDADE_FONTE_SCORE[fonteUpper] ?? 10;

  const t = ((artigo.title || '') + ' ' + (artigo.summary || '')).toLowerCase();
  const cat = PALAVRAS_OPERACOES_SCORE.some(p => t.includes(p)) ? 'operacoes'
    : PALAVRAS_MERCADO_SCORE.some(p => t.includes(p)) ? 'mercado' : 'geral';
  const relevanciaOffshore = cat === 'operacoes' ? 30 : cat === 'mercado' ? 20 : 8;

  const impacto = PALAVRAS_IMPACTO_SCORE.some(p => t.includes(p)) ? 15 : 0;

  const imageUrl = artigo.image_url || null;
  const bonusImagem = (imageUrl && !IMAGEM_INVALIDA_SCORE.some(re => re.test(imageUrl))) ? 5 : 0;

  return {
    editorial_score: recencia + autoridade + relevanciaOffshore + impacto + bonusImagem,
    score_reason: {
      recencia,
      autoridade,
      relevancia_offshore: relevanciaOffshore,
      impacto,
      bonus_imagem: bonusImagem,
      categoria: cat,
      fonte: artigo.image_credit || null,
      calculado_em: new Date(agora).toISOString()
    }
  };
}

/* =========================================================================
   CAMADA EDITORIAL — Buddy + Impacto Offshore
   Funções copiadas de producao-ownews-git/worker.js (Impacto Offshore 1.0,
   2026-10-06). Geram buddy_summary e why_it_matters no momento da inserção
   para que 100% dos artigos publicados tenham esses campos no banco.
   Mantidas sincronizadas manualmente entre os dois workers.
======================================================================== */

const BUDDY_FRASES_PROIBIDAS = [
  'em um movimento estratégico', 'num movimento estratégico',
  'reforça seu compromisso', 'reforça o compromisso',
  'marca um novo capítulo', 'novo capítulo',
  'promete revolucionar', 'vai revolucionar',
  'vai gerar novas vagas', 'vai gerar vagas', 'deve gerar vagas', 'gerar milhares de vagas',
  'isso vai gerar', 'abre caminho para', 'é um divisor de águas',
  'pode afetar produção, logística, contratos ou mobilização',
  'o impacto operacional depende dos desdobramentos',
  'nesta edição', 'foto: divulgação', 'foto: reprodução'
];

function validarTextoCamadaEditorial(texto) {
  if (typeof texto !== 'string') return { ok: false, motivo: 'nao_string' };
  const t = texto.trim();
  if (t.length < 40) return { ok: false, motivo: 'curto' };
  if (t.endsWith('...') || t.endsWith('…') || /\w\.{2,}$/.test(t)) return { ok: false, motivo: 'truncado' };
  if (t.length > 600) return { ok: false, motivo: 'longo' };
  if (/<[a-z!\/][^>]*>/i.test(t)) return { ok: false, motivo: 'html' };
  const frases = t.split(/(?<=[.!?])\s+/).filter((f) => f.trim().length > 0);
  if (frases.length < 1 || frases.length > 4) return { ok: false, motivo: 'frases' };
  const baixo = t.toLowerCase();
  const proibida = BUDDY_FRASES_PROIBIDAS.find((p) => baixo.includes(p));
  if (proibida) return { ok: false, motivo: 'frase_proibida:' + proibida };
  return { ok: true, motivo: null };
}

function ehCopiaDoLead(gerado, resumoOriginal) {
  if (!gerado || !resumoOriginal) return false;
  var norm = function(s) {
    return s.toLowerCase().replace(/[^a-zà-ü\s]/g, ' ').split(/\s+/).filter(function(w) { return w.length > 4; });
  };
  var gW = norm(String(gerado).slice(0, 200));
  var rW = norm(String(resumoOriginal).slice(0, 200));
  if (!gW.length || !rW.length) return false;
  var rSet = {};
  rW.forEach(function(w) { rSet[w] = true; });
  var overlap = gW.filter(function(w) { return rSet[w]; }).length;
  return overlap / Math.max(gW.length, 1) > 0.70;
}

function validarImpactoOffshore(texto) {
  if (!texto || typeof texto !== 'string') return { ok: false, motivo: 'vazio' };
  const t = texto.trim();
  if (t.length < 40) return { ok: false, motivo: 'muito_curto' };
  const PROIBIDOS = [
    { re: /pode\s+gerar\s+(novas?\s+)?vagas/i,              label: 'vagas_sem_base' },
    { re: /novas?\s+oportunidades\s+para\s+profissionais/i, label: 'oportunidades_vagas' },
    { re: /mercado\s+offshore\s+continua\s+aquecido/i,      label: 'boilerplate_aquecido' },
    { re: /refor[çc]a\s+a\s+import[aâ]ncia\s+do\s+setor/i, label: 'boilerplate_importancia' },
    { re: /importante\s+avan[çc]o\s+para\s+o\s+setor/i,    label: 'boilerplate_avanco' },
    { re: /pode\s+impactar\s+toda\s+a\s+cadeia/i,           label: 'boilerplate_cadeia' },
    { re: /aumento\s+de\s+sal[aá]rios/i,                    label: 'salarios_sem_base' },
    { re: /com base no conte[uú]do dispon[ií]vel[\s\S]{0,40}n[aã]o [eé] poss[ií]vel afirmar/i, label: 'boilerplate_limitacao_generica' },
  ];
  for (let i = 0; i < PROIBIDOS.length; i++) {
    if (PROIBIDOS[i].re.test(t)) return { ok: false, motivo: PROIBIDOS[i].label };
  }
  return { ok: true };
}

function decodeHtmlEntities(s) {
  return s.replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/&quot;/gi,'"')
    .replace(/&apos;/gi,"'").replace(/&atilde;/gi,'ã').replace(/&otilde;/gi,'õ')
    .replace(/&eacute;/gi,'é').replace(/&ecirc;/gi,'ê').replace(/&oacute;/gi,'ó')
    .replace(/&ocirc;/gi,'ô').replace(/&aacute;/gi,'á').replace(/&iacute;/gi,'í')
    .replace(/&uacute;/gi,'ú').replace(/&ccedil;/gi,'ç').replace(/&Ccedil;/gi,'Ç')
    .replace(/&Atilde;/gi,'Ã').replace(/&Otilde;/gi,'Õ').replace(/&Eacute;/gi,'É')
    .replace(/&#\d+;/g,' ').replace(/&[a-z]+;/gi,' ');
}
function gerarBuddySummaryFallback(artigo) {
  const titulo = String((artigo && artigo.title) || '').trim();
  const resumo = String((artigo && artigo.summary) || '').trim();
  const corpo  = decodeHtmlEntities(String((artigo && artigo.content) || '').trim());
  const base = (corpo.length > resumo.length && corpo !== resumo) ? corpo : resumo;
  if (!base || base.length < 80) return null;
  const textoNorm = base.replace(/\n{2,}/g, '. ').replace(/\n/g, ' ').replace(/  +/g, ' ');
  const todas = (textoNorm.match(/[^.!?]+[.!?]+/g) || []).map((f) => f.trim()).filter((f) => f.length >= 28 && f.length <= 300);
  if (!todas.length) return null;
  const tWords = titulo.toLowerCase().replace(/[^\wà-ú\s]/g, '').split(/\s+/).filter((w) => w.length > 4);
  const maxOverlap = Math.min(4, Math.max(2, Math.ceil(tWords.length * 0.65)));
  const filtradas = todas.filter((f) => {
    const fl = f.toLowerCase();
    const overlap = tWords.filter((w) => fl.includes(w)).length;
    return overlap < maxOverlap;
  });
  const filtradas2 = filtradas.filter((f) => !ehCopiaDoLead(f, resumo));
  const candidatas = (filtradas2.length >= 1 ? filtradas2 : filtradas.length >= 1 ? filtradas : todas).slice(0, 3);
  for (let n = Math.min(3, candidatas.length); n >= 1; n--) {
    const t = candidatas.slice(0, n).join(' ').trim();
    if (validarTextoCamadaEditorial(t).ok && !ehCopiaDoLead(t, resumo)) return t;
  }
  return null;
}

function gerarImpactoOffshoreFallback(artigo) {
  const titulo = String((artigo && artigo.title)   || '').trim();
  const resumo = String((artigo && artigo.summary) || '').trim();
  const corpo  = String((artigo && artigo.content) || '').trim();
  const base   = [titulo, resumo, corpo].filter(Boolean).join(' ');

  const ENTIDADES = [
    { re: /\bpetrobras\b/i,                          nome: 'Petrobras' },
    { re: /\bppsa\b/i,                               nome: 'PPSA' },
    { re: /\banp\b/i,                                nome: 'ANP' },
    { re: /\bequinor\b/i,                            nome: 'Equinor' },
    { re: /\bshell\b/i,                              nome: 'Shell' },
    { re: /\bsbm\s+offshore\b|\bsbm\b/i,             nome: 'SBM Offshore' },
    { re: /\bmodec\b/i,                              nome: 'MODEC' },
    { re: /\bsaipem\b/i,                             nome: 'Saipem' },
    { re: /\bsubsea\s*7\b/i,                         nome: 'Subsea 7' },
    { re: /\bschlumberger\b|\bslb\b/i,               nome: 'SLB' },
    { re: /\bhalliburton\b/i,                        nome: 'Halliburton' },
    { re: /\btransocean\b/i,                         nome: 'Transocean' },
    { re: /\bvalaris\b/i,                            nome: 'Valaris' },
    { re: /\bocyan\b/i,                              nome: 'Ocyan' },
    { re: /\bchevron\b/i,                            nome: 'Chevron' },
    { re: /\btotalenergies\b|\btotal\s+energies\b/i, nome: 'TotalEnergies' },
    { re: /\bbp\b/i,                                 nome: 'BP' },
    { re: /\bbrava\s+energia\b/i,                    nome: 'Brava Energia' },
    { re: /\benauta\b/i,                             nome: 'Enauta' },
    { re: /\bprio\b/i,                               nome: 'PRIO' },
    { re: /\bocean\s*rig\b/i,                        nome: 'Ocean Rig' },
    { re: /\bodfjell\b/i,                            nome: 'Odfjell' },
    { re: /\bseadrill\b/i,                           nome: 'Seadrill' },
    { re: /\bdof\s+(?:group|subsea|asl)?\b/i,        nome: 'DOF Group' },
    { re: /\beni\b/i,                                nome: 'Eni' },
    { re: /\bnoble\s+(?:corp|drill|offshore)?\b/i,   nome: 'Noble' },
    { re: /\bborr\s+drilling\b/i,                    nome: 'Borr Drilling' },
    { re: /\bshelf\s+drilling\b/i,                   nome: 'Shelf Drilling' },
    { re: /\bpacific\s+drilling\b/i,                 nome: 'Pacific Drilling' },
    { re: /\brepsol\b/i,                             nome: 'Repsol' },
    { re: /\bconoco\s*phillips\b/i,                  nome: 'ConocoPhillips' },
    { re: /\bqatar\s*energy\b/i,                     nome: 'QatarEnergy' },
    { re: /\bbakerh\w+\b|\bbaker\s+hughes\b/i,       nome: 'Baker Hughes' },
    { re: /\btechnip\w*\b/i,                         nome: 'TechnipFMC' },
    { re: /\bwoodside\b/i,                           nome: 'Woodside' },
    { re: /\btgs\b/i,                                nome: 'TGS' },
    { re: /\bpgs\b/i,                                nome: 'PGS' },
    { re: /\bcgx?\b|\bcgg\b/i,                       nome: 'CGG' },
    { re: /\bsapura\b/i,                             nome: 'Sapura' },
    { re: /\bdiamond\s+offshore\b/i,                 nome: 'Diamond Offshore' },
    { re: /\bmaersk\s+drilling\b/i,                  nome: 'Maersk Drilling' },
    { re: /\bstena\s+drilling\b/i,                   nome: 'Stena Drilling' },
    { re: /\bvantage\s+drilling\b/i,                 nome: 'Vantage Drilling' },
  ];
  const TEMAS = [
    { re: /\bfpso\b/i,                        desc: 'unidades FPSO' },
    { re: /\bsemisubmers/i,                   desc: 'plataformas semissubmersíveis' },
    { re: /\bjack.?up\b/i,                    desc: 'sondas jack-up' },
    { re: /\bdrillship\b|\bnavio.?sonda\b/i,  desc: 'navios-sonda' },
    { re: /\bsubsea\b|\bsubmar[i]/i,          desc: 'tecnologia subsea' },
    { re: /\bmanifold\b/i,                    desc: 'manifolds submarinos' },
    { re: /\briser\b/i,                       desc: 'risers' },
    { re: /\bumbilical\b/i,                   desc: 'umbilicais' },
    { re: /\bflowline\b/i,                    desc: 'flowlines' },
    { re: /\bperfura[çc]/i,                   desc: 'perfuração de poços' },
    { re: /\bcomple[çt][aã]o\b/i,             desc: 'completação de poços' },
    { re: /\bpré.sal|pre.sal\b/i,             desc: 'pré-sal' },
    { re: /\bbúzios\b|\bbuzios\b/i,           desc: 'campo de Búzios' },
    { re: /\bcampo\s+de\s+lula\b/i,           desc: 'campo de Lula' },
    { re: /\blibra\b/i,                       desc: 'campo de Libra' },
    { re: /\bbacia\s+de\s+santos\b/i,         desc: 'Bacia de Santos' },
    { re: /\bbacia\s+de\s+campos\b/i,         desc: 'Bacia de Campos' },
    { re: /\brov\b/i,                         desc: 'ROVs submarinos' },
    { re: /\báguas?\s+profundas?\b/i,         desc: 'águas profundas' },
    { re: /\bultraprofund/i,                  desc: 'águas ultraprofundas' },
    { re: /\blng\b|\bgnl\b/i,                 desc: 'GNL' },
    { re: /\bsísmic[ao]\b|\bseismic\b/i,      desc: 'pesquisa sísmica' },
    { re: /\bdesmantel/i,                     desc: 'desmantelamento' },
    { re: /\bmopu\b/i,                        desc: 'unidades MOPU' },
    { re: /\bplataform/i,                     desc: 'plataformas offshore' },
    { re: /\bembarca[çc][aã]o\b|\bvess[e]l\b/i, desc: 'embarcações de suporte' },
    { re: /\bpoço\s+(?:explorat|produt|inject)/i, desc: 'poços offshore' },
    { re: /\bduto\b|\bpipeline\b/i,           desc: 'dutos submarinos' },
    { re: /\bbrent\b|\bwti\b|\bbarril\s+(?:de\s+)?(?:petróleo|crude|óleo)\b|\bcotação\s+(?:do\s+)?(?:petróleo|barril)\b|\bpreço\s+(?:do\s+)?petróleo\b/i, desc: 'preço do petróleo', tipo: 'preco_petroleo' },
    { re: /\bprodução\s+(?:de\s+)?(?:petróleo|gás|óleo)\b/i,   desc: 'produção de petróleo e gás', tipo: 'producao_petroleo' },
    { re: /\bexplora[çc][aã]o\s+(?:de\s+)?(?:petróleo|gás|óleo|bloco|bacia)\b/i, desc: 'exploração offshore', tipo: 'exploracao' },
    { re: /\bgás\s+natural\b/i,               desc: 'gás natural offshore', tipo: 'gas_natural' },
    { re: /\bE&P\b|\bexplora[çc][aã]o\s+e\s+produ[çc][aã]o\b/i, desc: 'exploração e produção', tipo: 'ep' },
  ];
  const TIPOS = [
    { re: /\bcontrat[aoa]\b|\badjudic|\baward\b/i,              tipo: 'contrato' },
    { re: /\blicita[çc][aã]o\b/i,                               tipo: 'licitacao' },
    { re: /\binvestimento\b|\baporte\b/i,                        tipo: 'investimento' },
    { re: /\bregula[çc][aã]o\b|\bportaria\b|\bresolu[çc][aã]o\b/i, tipo: 'regulacao' },
    { re: /\bconcess[aã]o\b/i,                                  tipo: 'concessao' },
    { re: /\bprodução\b|\bextração\b/i,                         tipo: 'producao' },
    { re: /\bdescomiss|\bdesmantel/i,                           tipo: 'descomissionamento' },
    { re: /\btecnologia\b|\binovação\b/i,                       tipo: 'tecnologia' },
    { re: /\bacidente\b|\bincidente\b|\bvazamento\b/i,          tipo: 'seguranca' },
    { re: /\bfase\s+(?:inicial|de\s+estudo|explorat)/i,         tipo: 'fase_inicial' },
    { re: /\bconvers[aã]o\b/i,                                  tipo: 'conversao' },
    { re: /\bmobiliza[çc][aã]o\b/i,                             tipo: 'mobilizacao' },
    { re: /\baquisi[çc][aã]o\b/i,                               tipo: 'aquisicao' },
    { re: /\bparceria\b|\bjoint\s+venture\b|\bjv\b/i,           tipo: 'parceria' },
  ];
  const LIMITACOES = {
    contrato:            'O anúncio não informa, neste momento, início de operações, mobilização de equipes ou geração de vagas.',
    licitacao:           'O resultado não implica, neste momento, contratação de pessoal ou início de operações.',
    investimento:        'O comunicado não especifica, neste momento, cronograma de operações, contratações ou expansão de frota.',
    regulacao:           'O texto regulatório não determina, neste momento, impactos diretos em empregos ou operações em campo.',
    concessao:           'A concessão de blocos é etapa inicial; exploração, desenvolvimento e produção dependem de decisões e investimentos futuros.',
    producao:            'Os dados refletem o estado atual das operações e não implicam, por si só, novas contratações ou expansões.',
    descomissionamento:  'O processo pode resultar em redução gradual de atividades nessas instalações ao longo do tempo.',
    tecnologia:          'O comunicado não especifica contratos, aplicações ou contratações derivadas neste momento.',
    seguranca:           'Incidentes em operações offshore têm impacto direto na segurança dos trabalhadores e podem resultar em paralisações ou revisões operacionais.',
    fase_inicial:        'Trata-se de etapa inicial; não é possível afirmar, neste momento, impacto direto em vagas ou operações.',
    conversao:           'O processo de conversão altera a configuração operacional da unidade, podendo afetar escalas e equipes envolvidas.',
    mobilizacao:         'A mobilização representa o início concreto de atividades de campo com potencial impacto em contratações locais.',
    aquisicao:           'Mudanças de controle societário podem afetar contratos em vigor, fornecedores e mobilizações de pessoal.',
    parceria:            'A parceria define responsabilidades operacionais e pode influenciar contratações e fornecimento no setor.',
    geral:               'Acompanhe os desdobramentos para avaliar impactos operacionais, contratos ou mobilizações específicas no setor offshore.',
    preco_petroleo:      'O nível de preço do barril afeta diretamente a equação econômica de projetos offshore: rentabilidade dos contratos, decisões de afretamento e cronograma de mobilizações.',
    producao_petroleo:   'Os dados de produção refletem o desempenho real das instalações offshore em operação.',
    exploracao:          'Resultados exploratórios determinam a viabilidade de futuros projetos de desenvolvimento offshore.',
    gas_natural:         'O gás natural é produzido associado ao petróleo em plataformas offshore, afetando diretamente a operação das unidades de produção.',
    ep:                  'Decisões de exploração e produção afetam diretamente o volume de trabalho offshore, o calendário de mobilizações e o nível de contratações no setor.',
  };

  const entidades = ENTIDADES.filter((e) => e.re.test(base)).map((e) => e.nome);
  const temasMatched = TEMAS.filter((t) => t.re.test(base));
  const temas = temasMatched.map((t) => t.desc);
  const tipoMatch = TIPOS.find((t) => t.re.test(base));
  const temaComTipo = temasMatched.find((t) => t.tipo);
  const tipo = tipoMatch ? tipoMatch.tipo : (temaComTipo ? temaComTipo.tipo : 'geral');
  const limitacao = LIMITACOES[tipo] || LIMITACOES.geral;

  // Requer ao menos um tema offshore explícito; entidade sozinha não é impacto.
  if (!temas.length) return null;

  const principaisEntidades = entidades.slice(0, 2).join(' e ');
  const principaisTemas = temas.slice(0, 2).join(' e ');

  let parte1 = '';
  if (principaisTemas && principaisEntidades) {
    parte1 = 'A informação envolve ' + principaisTemas + ', com participação de ' + principaisEntidades + '.';
  } else if (principaisTemas) {
    parte1 = 'O assunto está diretamente relacionado a ' + principaisTemas + ', segmento central para as operações offshore.';
  } else {
    return null;
  }

  const texto = (parte1 + ' ' + limitacao).trim();
  if (!validarImpactoOffshore(texto).ok) return null;
  return texto;
}

/* gerarCamadaEditorialParaArtigo — gera buddy_summary e why_it_matters para
   um artigo com base no seu conteúdo. Retorna { buddy_summary, why_it_matters }.
   Nunca inventa dados: usa apenas o que está no artigo. */
function gerarCamadaEditorialParaArtigo(artigo) {
  const buddy = gerarBuddySummaryFallback(artigo);
  const impacto = gerarImpactoOffshoreFallback(artigo);
  return {
    buddy_summary: buddy || null,
    why_it_matters: impacto || null
  };
}

/* ==== QUALIDADE EDITORIAL 2.1: INICIO ====
   Missão AdSense 2.1 (2026-10-17). Bloco IDÊNTICO em ownews-git/worker.js e
   shrill-pond-a915/worker.js (teste de paridade em tests/qualidade_editorial_test.js).
   Funções puras, sem dependência externa:
   - detectarErrosTexto: artefatos de scraping/truncamento/HTML/UI.
   - sanearTextoPublicacao: correções mecânicas seguras ("..", espaços antes
     de pontuação, entidades HTML) — nunca reescreve conteúdo.
   - similaridadeTextos / trechoCopiadoDaFonte: anti-cópia lead↔Buddy,
     Buddy↔impacto, lead↔impacto e Buddy↔corpo da fonte.
   - validarBuddyPublicavel / validarImpactoPublicavel: gate único usado na
     geração (collector) e na exibição (frontend).
   - classificarIndexacaoNoticia: INDEXABLE | NOINDEX | EDITORIAL_INCOMPLETE | DESCARTAR. */
const Q21_STOP = new Set(('a o e de da do das dos em no na nos nas um uma uns umas para por com sem que se ao aos as os mais menos como ja foi sao ser esta este essa esse isso isto pela pelo pelas pelos entre sobre apos ate tambem ainda seu sua seus suas nao sim muito mas ou quando onde qual quais the and for with from that this was were has have its are will into than over after said').split(' '));
function q21Tokens(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !Q21_STOP.has(w));
}
function q21Bigramas(tokens) {
  const r = new Set();
  for (let i = 0; i < tokens.length - 1; i++) r.add(tokens[i] + ' ' + tokens[i + 1]);
  return r;
}
/* contencao: fração das palavras de A presentes em B. bigramas: fração dos
   pares consecutivos de A presentes em B (detecta cópia/paráfrase rasa). */
function similaridadeTextos(a, b) {
  const ta = q21Tokens(a), tb = q21Tokens(b);
  if (!ta.length || !tb.length) return { contencao: 0, bigramas: 0 };
  const sb = new Set(tb);
  const contencao = ta.filter((w) => sb.has(w)).length / ta.length;
  const ba = q21Bigramas(ta), bb = q21Bigramas(tb);
  let c = 0; ba.forEach((x) => { if (bb.has(x)) c++; });
  return { contencao, bigramas: ba.size ? c / ba.size : 0 };
}
function q21Frases(texto) {
  return String(texto || '').trim().split(/(?<=[.!?])\s+(?=[A-ZÀ-Ú0-9"“(])/).map((f) => f.trim()).filter((f) => f.length > 0);
}
/* true se alguma frase do texto reproduz a fonte: sequência contínua de
   >= 8 palavras úteis idêntica à fonte, ou >= 90% dos pares de palavras de
   uma frase (>= 6 palavras) presentes na fonte. Calibrado em 2026-10-17:
   extração literal dá 1.0/frase inteira; reescrita real fica em 3–6. */
function trechoCopiadoDaFonte(texto, fonte) {
  if (!texto || !fonte) return false;
  const tf = q21Tokens(fonte);
  const bf = q21Bigramas(tf);
  if (!bf.size) return false;
  const nomes = q21NomesProprios(fonte);
  const sf = ' ' + tf.join(' ') + ' ';
  return q21Frases(texto).some((f) => {
    const t = q21Tokens(f);
    if (t.length < 6) return false;
    for (let i = 0; i + 8 <= t.length; i++) {
      const jan = t.slice(i, i + 8);
      if (jan.filter((x) => !q21Dado(x, nomes)).length >= 5 && sf.includes(' ' + jan.join(' ') + ' ')) return true;
    }
    const bg = q21BigramasProsa(t, nomes);
    if (bg.length < 4) return false;
    let c = 0; bg.forEach((x) => { if (bf.has(x)) c++; });
    return c / bg.length >= 0.9;
  });
}
/* Live Newsroom (2026-10-20): dado factual não é prosa. Número, unidade
   de medida e nome próprio da fonte ("225 mil barris", "Bacia de Santos",
   "P-82") são os fatos que a nota é obrigada a trazer — antes contavam
   como cópia e reprovavam toda ficha técnica. Cópia/paráfrase passa a
   ser medida no texto que sobra (verbos, ligações, estrutura); trecho
   copiado de verdade continua reprovando. */
const Q21_UNIDADES = new Set('mil milhao milhoes bilhao bilhoes trilhao barris bpd boe metros metro cubicos toneladas quilometros km kv gw mw mwh gwh hectares litros reais dolares usd brl dia dias ano anos mes meses horas'.split(' '));
function q21NomesProprios(fonte) {
  const mai = new Set(), min = new Set();
  String(fonte || '').replace(/[A-Za-zÀ-ú0-9][A-Za-zÀ-ú0-9-]*/g, (p) => {
    const tk = q21Tokens(p)[0];
    if (tk) (/^[A-ZÀ-Ú]/.test(p) ? mai : min).add(tk);
    return p;
  });
  min.forEach((x) => mai.delete(x));
  return mai;
}
function q21Dado(tk, nomes) { return /\d/.test(tk) || Q21_UNIDADES.has(tk) || nomes.has(tk); }
function q21BigramasProsa(tokens, nomes) {
  return [...q21Bigramas(tokens)].filter((x) => x.split(' ').some((y) => !q21Dado(y, nomes)));
}
/* Paráfrase rasa: fração dos pares de palavras de PROSA do texto que
   existem na fonte (pares só de dados não contam). */
function parafraseRasaDaFonte(texto, fonte) {
  const nomes = q21NomesProprios(fonte);
  const bg = q21BigramasProsa(q21Tokens(texto), nomes);
  if (!bg.length) return 0;
  const bf = q21Bigramas(q21Tokens(fonte));
  return bg.filter((x) => bf.has(x)).length / bg.length;
}
const Q21_UI_VAZAMENTO = /(inscreva-se|assine (a|nossa|já)|cadastre seu e-?mail|receba (as|nossas) (not[ií]cias|novidades)|leia (também|mais)\s*[:>]|clique aqui|compartilhe (esta|no)|teste gr[aá]tis|assista (a |à |às |aos |entrevistas|ao v[ií]deo)|todos os direitos reservados|siga-nos|newsletter (gratuita|di[aá]ria)|powered by|veja mais\s*$|saiba mais\s*$)/i;
function detectarErrosTexto(texto) {
  const t = String(texto || '');
  const e = [];
  if (/(^|[^.])\.\.(?!\.)/.test(t)) e.push('ponto_duplo');
  if (/\.{4,}|\s\.\.\.\s*$|…\s*$|\.\.\.\s*$/.test(t.trim())) e.push('reticencias_quebradas');
  if (/&(#\d{2,5}|#x[0-9a-f]{2,4}|[a-z]{2,8});/i.test(t)) e.push('entidade_html');
  if (/<[a-z\/!][^>]*>/i.test(t)) e.push('tag_html');
  if (/[A-Za-zÀ-ú0-9%)"”]\s+[,;:.!?](\s|$)/.test(t)) e.push('espaco_antes_pontuacao');
  if (/\(\s|\s\)/.test(t)) e.push('parenteses_espacados');
  if (Q21_UI_VAZAMENTO.test(t)) e.push('vazamento_ui');
  if (/[�\u0000-\u0008\u000B\u000C\u000E-\u001F]|Ã[\u0080-¿]|â€|Â\s/.test(t)) e.push('caractere_estranho');
  if (t.trim() && !/[.!?"”»)]$/.test(t.trim())) e.push('frase_incompleta');
  return e;
}
function pareceIngles(texto) {
  const w = String(texto || '').toLowerCase().match(/[a-zà-ú]+/g) || [];
  if (w.length < 8) return false;
  const en = new Set(['the', 'and', 'of', 'to', 'in', 'is', 'was', 'with', 'for', 'on', 'that', 'by', 'has', 'have', 'will', 'its', 'are', 'from', 'announced', 'company', 'which']);
  const pt = new Set(['de', 'da', 'do', 'que', 'em', 'para', 'com', 'uma', 'um', 'os', 'as', 'no', 'na', 'dos', 'das', 'foi', 'pela', 'pelo', 'não', 'são']);
  const nen = w.filter((x) => en.has(x)).length, npt = w.filter((x) => pt.has(x)).length;
  return nen >= 3 && nen > npt;
}
/* Correções mecânicas seguras; NÃO reescreve, não completa frase cortada. */
function sanearTextoPublicacao(texto) {
  let t = String(texto || '');
  const ent = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', ndash: '–', mdash: '—', hellip: '…', ordm: 'º', ordf: 'ª', deg: '°',
    aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', atilde: 'ã', otilde: 'õ', acirc: 'â', ecirc: 'ê', ocirc: 'ô', agrave: 'à', ccedil: 'ç', uuml: 'ü',
    Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Atilde: 'Ã', Otilde: 'Õ', Acirc: 'Â', Ecirc: 'Ê', Ocirc: 'Ô', Agrave: 'À', Ccedil: 'Ç' };
  t = t.replace(/&([a-zA-Z]{2,8});/g, (m, n) => (Object.prototype.hasOwnProperty.call(ent, n) ? ent[n] : m))
    .replace(/&#(\d{2,5});/g, (m, n) => { const c = parseInt(n, 10); return c >= 32 && c < 65536 ? String.fromCharCode(c) : ' '; })
    .replace(/&#x([0-9a-f]{2,4});/gi, (m, n) => String.fromCharCode(parseInt(n, 16)));
  t = t.replace(/([^.\s])\s*\.\.(?!\.)/g, '$1.')
    .replace(/[ \t]+([,;:.!?])(?=\s|$)/g, '$1')
    .replace(/\(\s+/g, '(').replace(/\s+\)/g, ')')
    .replace(/[ \t]{2,}/g, ' ');
  return t.trim();
}
const IMPACTO_GENERICO_RE = [
  /segmento central/i, /a informa[çc][aã]o envolve .{3,90}, com participa[çc][aã]o de/i,
  /acompanhe os desdobramentos/i, /neste momento/i, /por si s[oó]/i,
  /\bisso (pode|significa|importa|mostra|demonstra|refor[çc]a)\b/i, /\b[eé] importante porque\b/i,
  /\bpode(m)? (afetar|impactar|levar|influenciar|contribuir|gerar|atrair|abrir|impulsionar|beneficiar)\b/i,
  /crescimento da economia|desenvolvimento econ[oô]mico|seguran[çc]a energ[eé]tica nacional/i,
  /refor[çc]a (a|o|seu|sua)/i, /import[aâ]ncia (do|para o) setor/i, /setor offshore como um todo/i,
  /equa[çc][aã]o econ[oô]mica de projetos offshore/i, /desempenho real das instala[çc][õo]es/i,
  /produzido associado ao petr[oó]leo/i, /afetam diretamente o volume de trabalho/i,
  /pode(m)? resultar em/i, /potencial(mente)? (impacto|influenciar)/i
];
const IMPACTO_EMPREGO_RE = /\b(vagas?|empregos?|oportunidades?|contrata[çc][õo]es de pessoal|sal[aá]rios?)\b/i;
const IMPACTO_EMPREGO_EN_RE = /\b(jobs?|employ(?:s|ed|ees?|ment)?|hiring|hires?|workforce|recruit\w*|vacanc\w*|salar\w*|wages?)\b/i;
function q21Frasesbase(texto) {
  const v = validarTextoCamadaEditorial(texto);
  if (!v.ok) return [v.motivo];
  const m = [];
  detectarErrosTexto(texto).forEach((e) => m.push(e));
  if (pareceIngles(texto)) m.push('ingles');
  // frase redundante: >= 85% das palavras já ditas nas frases anteriores
  const fr = q21Frases(texto);
  for (let i = 1; i < fr.length; i++) {
    if (similaridadeTextos(fr[i], fr.slice(0, i).join(' ')).contencao >= 0.85) { m.push('frase_redundante'); break; }
  }
  return m;
}
/* Buddy: "O que aconteceu?" — 2 a 4 frases, próprio, não cópia do lead/fonte. */
function validarBuddyPublicavel(texto, artigo, opcoes) {
  const o = opcoes || {};
  if (!texto || typeof texto !== 'string') return { ok: false, motivos: ['vazio'] };
  const t = texto.trim();
  const m = q21Frasesbase(t);
  const nFrases = q21Frases(t).filter((f) => q21Tokens(f).length >= 3).length;
  if (!o.curadoria && (nFrases < 2 || nFrases > 4)) m.push('frases_' + nFrases);
  const lead = String((artigo && artigo.summary) || '');
  const titulo = String((artigo && artigo.title) || '');
  const sl = similaridadeTextos(t, lead);
  if (sl.bigramas >= 0.45 || sl.contencao >= 0.9) m.push('copia_lead');
  if (similaridadeTextos(t, titulo).contencao >= 0.9) m.push('copia_titulo');
  if (!o.curadoria) {
    // semFonte: matéria OWNews 4.0 — content é o corpo OWNews, não a fonte;
    // a checagem anti-cópia contra a fonte já foi feita na geração.
    const corpo = o.semFonte ? '' : String((artigo && (o.fonte || artigo.content)) || '');
    if (trechoCopiadoDaFonte(t, corpo) || trechoCopiadoDaFonte(t, lead)) m.push('copia_fonte');
  }
  return { ok: m.length === 0, motivos: m };
}
/* Impacto: "Por que isso importa para o offshore?" — específico, sem
   boilerplate/especulação, não repete Buddy nem lead, ancorado na matéria. */
function validarImpactoPublicavel(texto, artigo, buddy, opcoes) {
  const o = opcoes || {};
  if (!texto || typeof texto !== 'string') return { ok: false, motivos: ['vazio'] };
  const t = texto.trim();
  const m = q21Frasesbase(t);
  if (typeof validarImpactoOffshore === 'function' && !validarImpactoOffshore(t).ok) m.push('proibido_impacto');
  if (!o.curadoria) {
    const g = IMPACTO_GENERICO_RE.find((re) => re.test(t));
    if (g) m.push('generico');
    // Emprego/vagas/salário só quando a própria matéria trata disso
    // (concurso, contratação anunciada); senão é especulação.
    // Fonte em inglês fala de "jobs"/"hiring": a raiz em português sozinha
    // reprovava impacto correto (Live Newsroom 2026-10-20).
    const emp = t.match(IMPACTO_EMPREGO_RE);
    const baseEmp = [artigo && artigo.title, artigo && artigo.summary, o.fonte || (artigo && artigo.content)].join(' ');
    if (emp && !new RegExp(emp[0].slice(0, 4), 'i').test(baseEmp) && !IMPACTO_EMPREGO_EN_RE.test(baseEmp)) m.push('emprego_sem_base');
  }
  const lead = String((artigo && artigo.summary) || '');
  const sl = similaridadeTextos(t, lead);
  if (sl.bigramas >= 0.4 || sl.contencao >= 0.85) m.push('copia_lead');
  if (buddy) {
    const sb = similaridadeTextos(t, buddy);
    if (sb.bigramas >= 0.35 || sb.contencao >= 0.8) m.push('repete_buddy');
  }
  if (!o.curadoria) {
    const corpo = String((artigo && (o.fonte || artigo.content)) || '');
    if (!o.semFonte && trechoCopiadoDaFonte(t, corpo)) m.push('copia_fonte');
    // ancoragem: ao menos um nome próprio/número do impacto existe na matéria
    const base = q21Tokens([artigo && artigo.title, lead, corpo].join(' '));
    const setBase = new Set(base);
    // Nome/número ancorado; ignora só a palavra que abre frase (antes o
    // slice(1) descartava o 1º nome próprio quando a frase começava com
    // "A"/"O": "A decisão ... Halliburton" ficava sem âncora).
    const ancoras = [...t.matchAll(/\b([A-ZÀ-Ú][\wÀ-ú-]{2,}|\d[\d.,]*)/g)]
      .filter((x) => !/^[A-ZÀ-Ú]/.test(x[0]) || !/(^|[.!?]\s+)$/.test(t.slice(0, x.index)))
      .map((x) => q21Tokens(x[0])[0]).filter(Boolean);
    // semFonte (exibição de matéria OWNews): a âncora já foi conferida
    // contra a fonte na geração; o corpo OWNews é síntese e pode omitir nomes.
    if (!o.semFonte && !ancoras.some((a) => setBase.has(a))) m.push('sem_ancora');
  }
  return { ok: m.length === 0, motivos: m };
}
/* ---- MATÉRIA OWNEWS 4.0 (Missão Editorial Original, 2026-10-17) ----
   A notícia publicada é texto do OWNews, não a matéria da fonte:
   - buddy_source = 'ownews': articles.content guarda o CORPO EDITORIAL
     OWNEWS (síntese própria dos fatos, 2+ parágrafos), buddy_summary o
     "Buddy resume" e why_it_matters o impacto para o offshore. O texto
     coletado da fonte fica arquivado no storage do BuddyIAPoller
     (collector, chave 'fonte:<id>') para auditoria e reprocessamento.
   - buddy_source = 'insuficiente': a fonte não traz fatos para uma matéria
     própria — página continua acessível (registro + link), fora do índice.
   - qualquer outro valor = acervo legado ainda não convertido: o corpo da
     fonte NUNCA é exibido e a página fica fora do índice. */
const MATERIA_OWNEWS = 'ownews';
// Construções de "texto de IA" vetadas pela regra editorial OWNews. Não é
// lista de palavras: são fórmulas de abertura/conclusão que se repetem.
const Q4_CLICHES = [
  /\bem um movimento que\b/i, /\beste (desenvolvimento|movimento|an[uú]ncio) (representa|marca|refor[çc]a)\b/i,
  /\bvale (destacar|ressaltar|lembrar|mencionar)\b/i, /\bem (resumo|suma)\b/i, /\bo cen[aá]rio evidencia\b/i,
  /^para o setor offshore,/im, /\bisso refor[çc]a\b/i, /\b[eé] importante (notar|destacar|ressaltar)\b/i,
  /\bdesempenha(r)? um papel (crucial|fundamental|importante|central)\b/i, /\bmarco (importante|significativo|hist[oó]rico)\b/i,
  /\bpasso (importante|significativo|crucial)\b/i, /\bcen[aá]rio (desafiador|promissor)\b/i, /\bnesse contexto\b/i,
  /\bconsolida (sua|a) posi[çc][aã]o\b/i, /\bem um cen[aá]rio de\b/i, /\bfica claro que\b/i
];
// TODO/XXX só em maiúsculas: "todo" e "Método" são português legítimo.
const Q4_PLACEHOLDER = /lorem ipsum|\[(inserir|fonte|link|data|nome)[^\]]*\]|\bplaceholder\b|n[aã]o h[aá] informa[çc][oõ]es dispon[ií]veis/i;
const Q4_MARCADOR = /(^|[^A-Za-zÀ-ú])(TODO|XXX|TBD)([^A-Za-zÀ-ú]|$)/;
function paragrafosCorpo(corpo) {
  return String(corpo || '').split(/\n\s*\n/).map((p) => p.replace(/\s+/g, ' ').trim()).filter(Boolean);
}
/* Todo número citado no texto gerado precisa existir na matéria (normaliza
   separadores: "5,851" casa com "5.851"/"5851"). Anos e percentuais idem.
   "70 mil" é a forma do português para "70,000"/"70.000" (P0 2026-10-19:
   matéria em inglês com "70,000 hours" reprovava o texto correto). */
function numerosSustentadosPelaFonte(texto, fonte) {
  const nums = (s) => {
    const r = [];
    String(s || '').replace(/(\d[\d.,]*)(\s+mil(?![A-Za-zÀ-ú]))?/g, (_, n, mil) => {
      const d = n.replace(/[.,]/g, '').replace(/^0+(?=\d)/, '');
      if (!d) return _;
      const v = [d];
      if (mil) {
        const p = n.replace(/[.,]+$/, '').match(/^(\d+)(?:[.,](\d{1,2}))?$/);
        if (p) v.push((p[1] + (p[2] || '').padEnd(3, '0')).replace(/^0+(?=\d)/, ''));
      }
      r.push(v);
      return _;
    });
    return r;
  };
  const daFonte = new Set(nums(fonte).flat());
  return nums(texto).every((v) => v.some((n) => daFonte.has(n)));
}
/* Número que na fonte é ESPECIFICAÇÃO técnica ("20,000 psi", "525 kV") e no
   texto virou QUANTIDADE ("20 mil árvores") — erro real de 21/10/2026.
   Só vale quando a fonte nunca usa o número sem a unidade. */
const Q4_UNIDADE_TECNICA = /^\s*(?:mil\s+)?(psi|kv|mw|gw|mwh|gwh|kw|hp|bar)\b/i;
function numeroComUnidadeTrocada(texto, fonte) {
  const ocorr = (s) => {
    const r = [];
    String(s || '').replace(/(\d[\d.,]*\d|\d)(\s+mil(?![A-Za-zÀ-ú]))?/g, (m, n, mil, pos, str) => {
      const p = n.match(/^(\d+)(?:[.,](\d{1,2}))?$/);
      const v = [n.replace(/[.,]/g, '').replace(/^0+(?=\d)/, '')];
      if (mil && p) v.push((p[1] + (p[2] || '').padEnd(3, '0')).replace(/^0+(?=\d)/, ''));
      const u = (str.slice(pos + n.length, pos + n.length + 16).match(Q4_UNIDADE_TECNICA) || [])[1];
      r.push({ v, u: u ? u.toLowerCase() : null });
      return m;
    });
    return r;
  };
  const daFonte = {};
  ocorr(fonte).forEach((o) => o.v.forEach((x) => { const e = daFonte[x] || (daFonte[x] = { u: 0, sem: false }); if (o.u) e.u++; else e.sem = true; }));
  return ocorr(texto).some((o) => !o.u && o.v.some((x) => daFonte[x] && daFonte[x].u && !daFonte[x].sem));
}
/* Impacto especulativo (auditoria 2026-10-22: "pode elevar a demanda",
   "podendo gerar novos contratos", "cadeia offshore"). Só na geração —
   na exibição não derruba matéria já publicada. */
const IMPACTO_ESPECULATIVO_RE = /\b(pode(m)?|podendo|poder[aá]|poder[aã]o)\s+(\S+\s+)?(elevar|acelerar|aumentar|ampliar|estimular|gerar|abrir|impulsionar|beneficiar|criar|atrair)\b|\bcadeia (de suprimentos |de servi[çc]os )?offshore\b/i;
function clicheIA(texto) {
  const re = Q4_CLICHES.find((r) => r.test(String(texto || '')));
  return re ? String(texto).match(re)[0].toLowerCase() : null;
}
/* Corpo editorial OWNews: fatos e contexto, organizados pelo OWNews.
   opcoes.fonte (geração/backfill): material da fonte — ativa anti-cópia,
   anti-paráfrase rasa, conferência de números e teto de tamanho.
   Sem fonte (exibição): só forma, clichê e repetição entre os 3 blocos. */
function validarCorpoOWNews(corpo, artigo, buddy, impacto, opcoes) {
  const o = opcoes || {};
  if (!corpo || typeof corpo !== 'string' || !corpo.trim()) return { ok: false, motivos: ['vazio'] };
  const t = corpo.trim();
  const pars = paragrafosCorpo(t);
  const m = [];
  if (pars.length < 2) m.push('paragrafos_' + pars.length);
  if (pars.length > 7) m.push('paragrafos_' + pars.length);
  if (t.length < 320) m.push('curto');
  if (t.length > 4200) m.push('longo');
  if (Q4_PLACEHOLDER.test(t) || Q4_MARCADOR.test(t)) m.push('placeholder');
  const erros = detectarErrosTexto(pars.join(' ')).filter((e) => e !== 'espaco_antes_pontuacao');
  if (erros.length) m.push(erros[0]);
  if (pars.some((p) => !/[.!?"”»)]$/.test(p))) m.push('paragrafo_incompleto');
  if (pareceIngles(t)) m.push('ingles');
  const c = clicheIA(t);
  if (c) m.push('cliche_ia:' + c);
  const fr = q21Frases(pars.join(' '));
  for (let i = 1; i < fr.length; i++) {
    if (q21Tokens(fr[i]).length >= 5 && similaridadeTextos(fr[i], fr.slice(0, i).join(' ')).contencao >= 0.85) { m.push('frase_redundante'); break; }
  }
  const titulo = String((artigo && artigo.title) || '');
  if (titulo && similaridadeTextos(fr[0] || '', titulo).contencao >= 0.95 && q21Tokens(fr[0]).length <= q21Tokens(titulo).length + 2) m.push('repete_titulo');
  // Os três blocos têm funções diferentes: Buddy (o que aconteceu, curto),
  // corpo (fatos e contexto), impacto (por que interessa ao offshore).
  if (buddy && trechoCopiadoDaFonte(buddy, t)) m.push('repete_buddy');
  if (impacto && trechoCopiadoDaFonte(impacto, t)) m.push('repete_impacto');
  if (o.fonte) {
    const fonte = String(o.fonte);
    const lead = String((artigo && artigo.summary) || '');
    if (trechoCopiadoDaFonte(t, fonte) || trechoCopiadoDaFonte(t, lead)) m.push('copia_fonte');
    // 0,4 → 0,3 (auditoria 2026-10-22): reescritas coladas em fonte em
    // português passavam com 0,30–0,34; acima disso vira 2ª redação.
    if (parafraseRasaDaFonte(t, fonte) >= 0.3) m.push('parafrase_rasa');
    if (!numerosSustentadosPelaFonte(t, [titulo, lead, fonte].join(' '))) m.push('numero_sem_fonte');
    if (t.length > Math.max(fonte.length * 1.15 + 250, 700)) m.push('maior_que_fonte');
  }
  return { ok: m.length === 0, motivos: m };
}
/* Gate completo da matéria OWNews (geração, backfill e testes). Buddy e
   corpo são obrigatórios. O impacto é OPCIONAL (16/12/2026): o prompt já
   manda devolver impacto "" sem consequência concreta sustentada pela
   matéria, mas o gate reprovava esse vazio — só passava a nota que
   inventava impacto. Impacto presente continua passando pelo gate inteiro. */
function validarMateriaOWNews(mat, artigo, fonte) {
  const f = String(fonte || '');
  const base = [artigo && artigo.title, artigo && artigo.summary, f].join(' ');
  const buddy = mat && mat.buddy_summary ? sanearTextoPublicacao(mat.buddy_summary) : '';
  const impacto = mat && mat.why_it_matters ? sanearTextoPublicacao(mat.why_it_matters) : '';
  const corpo = mat && mat.corpo ? String(mat.corpo).split(/\n\s*\n/).map(sanearTextoPublicacao).filter(Boolean).join('\n\n') : '';
  const vb = buddy ? validarBuddyPublicavel(buddy, artigo, { fonte: f }) : { motivos: ['vazio'] };
  const vi = impacto ? validarImpactoPublicavel(impacto, artigo, buddy, { fonte: f }) : { motivos: [] };
  const vc = validarCorpoOWNews(corpo, artigo, buddy, impacto, { fonte: f });
  const motivos = vb.motivos.map((x) => 'buddy:' + x)
    .concat(vi.motivos.map((x) => 'impacto:' + x), vc.motivos.map((x) => 'corpo:' + x));
  if (buddy && !numerosSustentadosPelaFonte(buddy, base)) motivos.push('buddy:numero_sem_fonte');
  if (impacto && !numerosSustentadosPelaFonte(impacto, base)) motivos.push('impacto:numero_sem_fonte');
  if (buddy && clicheIA(buddy)) motivos.push('buddy:cliche_ia');
  if (impacto && clicheIA(impacto)) motivos.push('impacto:cliche_ia');
  if (f) {
    if (impacto && IMPACTO_ESPECULATIVO_RE.test(impacto)) motivos.push('impacto:especulativo');
    [['buddy', buddy], ['corpo', corpo], ['impacto', impacto]].forEach(([k, v]) => { if (v && numeroComUnidadeTrocada(v, f)) motivos.push(k + ':numero_unidade_trocada'); });
  }
  // Impacto que só diz que "não afeta o offshore" não é impacto útil: a
  // nota não tem relevância offshore suficiente para ser publicada.
  if (impacto && /^[^;:.]{0,80}?\b(n[aã]o|nada|sem)\s+(\S+\s+){0,2}?(afeta|altera|alcan[çc]a|toca|envolve|muda|mexe|atinge|interfere|impacta|chega)\b[^;.]{0,40}\b(offshore|opera[çc][aã]o|opera[çc][oõ]es|plataformas?|produ[çc][aã]o|mar)\b/i.test(impacto)) motivos.push('impacto:sem_relevancia_offshore');
  return { ok: motivos.length === 0, motivos, buddy_summary: buddy, why_it_matters: impacto, corpo };
}
/* Título em inglês (press release publicado sem tradução): sem acento do
   português, sem palavra funcional do português e com palavra funcional ou
   verbo típico de release em inglês. */
// <idioma-ptbr> — bloco idêntico em ownews-git, coletor e publisher do Instagram (teste compara os três).
// Detector determinístico de idioma (PT-BR x inglês) por palavras funcionais. Acento NÃO decide:
// nomes próprios (Amapá, Búzios, Macaé) aparecem em textos em inglês — foi assim que
// "Petrobras hits paydirt ... Amapá waters" passou como português (incidente de 30/10/2026).
const IDIOMA_EN = new Set(('the of and to in for on with at by from into onto its it is are was were has have had be been being will would can could ' +
  'after over than this that these those their there our your his her they we you he she which who whose what when where while amid via ' +
  'but or not no more most also up out down off about against between through during before under without within across toward towards ' +
  'new first second third fourth fifth hits wins win secures secure awards award awarded signs sign signed launches launched completes completed complete ' +
  'expands acquires acquired orders ordered joins receives received keeps grows boosts eyes targets starts begins delivers delivered lands gets sets ' +
  'kicks taps makes takes moves nears reaches strikes inks bags scoops nets clinches unveils plans provides announces announced reports report ' +
  'release releases earnings quarterly quarter fleet status update results deal deals milestone paydirt waters arsenal ultra time look inside ' +
  'company firm group subsidiary agreement partnership selected conduct conducts testing tests successful successfully further largest biggest').split(/\s+/));
const IDIOMA_PT = new Set(('de da do das dos para com em no na nos nas que um uma uns umas por pela pelo pelas pelos ao aos à às é são e o os ' +
  'foi foram será serão ser está estão estava sobre entre após até como mais menos seu sua seus suas também já não ou nesta neste ' +
  'anuncia anunciou inicia iniciou conclui concluiu recebe recebeu assina assinou garante amplia ampliou lança lançou aprova aprovou ' +
  'registra registrou descobre perfura confirma confirmou fecha fechou ganha ganhou contrata contratou apresenta prevê vai tem ' +
  'nova novo novas novos primeira primeiro terceira terceiro segunda segundo poço poços campo bacia navio sonda plataforma petróleo ' +
  'gás contrato acordo empresa companhia milhões bilhões trimestre resultados área águas costa produção operação').split(/\s+/));
/** 'en' | 'pt' | 'indefinido' (texto curto sem palavra funcional, ex.: "ROV-USV"). */
function idiomaTexto(texto) {
  const t = String(texto || '');
  const ws = t.toLowerCase().normalize('NFC').match(/[a-zà-ÿ]+(?:['’][a-z]+)?/g) || [];
  let en = 0, pt = 0;
  for (const w of ws) { const b = w.replace(/['’]s$/, ''); if (IDIOMA_EN.has(b)) en++; if (IDIOMA_PT.has(b)) pt++; }
  if (/[a-z]['’]s\b/i.test(t)) en++; // possessivo inglês (Margin’s, Petrobras')
  if (en >= 2 && en > pt) return 'en';
  if (pt >= 2 && pt > en) return 'pt';
  if (en >= 1 && pt === 0) return 'en';
  if (pt >= 1 && en === 0) return 'pt';
  return 'indefinido';
}
/** Texto público em inglês? (vazio = não). */
function textoEmIngles(texto) {
  return !!texto && idiomaTexto(texto) === 'en';
}
// </idioma-ptbr>
/* Título em inglês: mesmo detector do bloco <idioma-ptbr> (o acento não decide). */
function tituloEmIngles(titulo) {
  return textoEmIngles(titulo);
}
/* Critério único de indexação de notícia (frontend: robots/sitemap; collector: gate).
   - DESCARTAR: sem material mínimo, título com erro, ou fora do escopo.
   - NOINDEX: fonte sem material para matéria própria ('insuficiente').
   - EDITORIAL_INCOMPLETE: não é matéria OWNews, ou falta Buddy, impacto ou
     corpo OWNews válido.
   - INDEXABLE: matéria OWNews com os três blocos válidos. */
function classificarIndexacaoNoticia(artigo, camada) {
  const motivos = [];
  const titulo = String((artigo && artigo.title) || '').trim();
  const resumo = String((artigo && artigo.summary) || '').trim();
  const corpo = String((artigo && artigo.content) || '').trim();
  if (!titulo || titulo.length < 15) motivos.push('titulo_ausente');
  const errTitulo = detectarErrosTexto(titulo + '.').filter((e) => e !== 'frase_incompleta' && e !== 'espaco_antes_pontuacao');
  if (errTitulo.length) motivos.push('titulo_' + errTitulo[0]);
  if (resumo.length + corpo.length < 80) motivos.push('sem_material');
  if (artigo && artigo.buddy_source === 'ia_fora_escopo') motivos.push('fora_escopo');
  if (motivos.length) return { estado: 'DESCARTAR', motivos };
  if (artigo.buddy_source === 'insuficiente') return { estado: 'NOINDEX', motivos: ['material_insuficiente'] };
  // Mesmo fato já publicado a partir de outra fonte: texto OWNews continua
  // acessível, mas só uma nota por evento entra no índice.
  if (artigo.buddy_source === 'duplicada') return { estado: 'NOINDEX', motivos: ['duplicada'] };
  if (artigo.buddy_source !== MATERIA_OWNEWS) return { estado: 'EDITORIAL_INCOMPLETE', motivos: ['sem_materia_ownews'] };
  if (tituloEmIngles(titulo)) motivos.push('titulo_ingles');
  if (!camada || !camada.buddy_summary) motivos.push('sem_buddy_valido');
  if (!camada || !camada.corpo) motivos.push('sem_corpo_ownews');
  if (motivos.length) return { estado: 'EDITORIAL_INCOMPLETE', motivos };
  return { estado: 'INDEXABLE', motivos: [] };
}
/* ==== QUALIDADE EDITORIAL 2.1: FIM ==== */

/* Mesmo critério de "thin" do frontend (ownews-git ehMateriaThin). */
function ehMateriaThin(artigo, _camada) {
  const corpo = String((artigo && artigo.content) || '').trim();
  const resumo = String((artigo && artigo.summary) || '').trim();
  if (corpo.length < 400) return true;
  if (resumo && corpo === resumo) return true;
  return false;
}

/* ==== CAMADA IA 2.1: INICIO ====
   Missão AdSense 2.1 (2026-10-17), ampliada na Missão Editorial Original 4.0
   (2026-10-17): a IA não escreve mais só o Buddy — escreve a MATÉRIA OWNEWS
   inteira a partir dos fatos da fonte: Buddy resume + corpo editorial
   próprio (2+ parágrafos) + impacto para o offshore. Os três são
   obrigatórios e passam pelo gate validarMateriaOWNews (bloco QUALIDADE
   EDITORIAL: anti-cópia, anti-paráfrase rasa, números conferidos, clichês
   de IA, repetição entre blocos). Reprovou = não publica.
   A matéria publicada guarda o corpo OWNews em articles.content
   (buddy_source='ownews'); o texto coletado da fonte vai para o arquivo
   interno do BuddyIAPoller (chave 'fonte:<hash>'), nunca para o leitor.
   Custo: 1–2 chamadas por matéria (~60–80 neurons cada com gpt-oss-120b),
   dentro do free tier de Workers AI (10 mil neurons/dia por conta); acima do
   limite a chamada falha e a matéria é tentada de novo na próxima coleta.
   Desligar: BUDDY_IA_ATIVO = false (nada é publicado sem matéria própria).
   Modelo (P0 Pipeline 2026-10-19): llama-3.3-70b aprovava ~1 em 6 no gate
   4.0 — insistia em "pode afetar/impactar" (impacto genérico) e parafraseava
   a fonte; entre 17/10 13:45 e 19/10 só 1 matéria nova foi publicada.
   gpt-oss-120b (mesmo Workers AI, sem custo extra) escreve texto próprio e
   classifica escopo com rigor (Oktoberfest/biodiesel = fora). Mesmo gate,
   mesmos critérios — só o redator mudou. Resposta no formato chat
   (choices[0].message.content), lida por extrairJsonIA. */
const BUDDY_IA_ATIVO = true;
const BUDDY_IA_MODELO = '@cf/openai/gpt-oss-120b';
// Modelo de raciocínio: esforço baixo cabe em max_tokens e ~70 neurons/chamada.
const BUDDY_IA_OPCOES_MODELO = { reasoning_effort: 'low' };
const BUDDY_IA_SISTEMA =
  'Você é redator do OWNews, portal brasileiro para quem trabalha no setor offshore de petróleo e gás. A matéria recebida é só MATERIAL FACTUAL: o OWNews não republica o texto da fonte, escreve a própria nota. Responda SOMENTE com um objeto JSON: ' +
  '{"relacao_offshore": "direta"|"indireta"|"nenhuma", "titulo": string, "buddy": string, "corpo": [string], "impacto": string}.\n\n' +
  'TITULO: o fato em uma frase factual de português do Brasil, até 110 caracteres, maiúscula só no início, em nomes próprios e siglas; sem exclamação, sem adjetivo de impacto, sem opinião. Se o título recebido já é assim, repita-o igual.\n\n' +
  'BUDDY ("Em poucas palavras, o que aconteceu?"): 2 ou 3 frases completas, até 420 caracteres, português do Brasil natural e direto, com palavras próprias (nenhuma sequência de mais de 6 palavras igual à matéria). Não repita o título nem reproduza a abertura da matéria: diga o fato central e o dado que o torna relevante.\n\n' +
  'CORPO: lista de 2 a 4 parágrafos curtos com os fatos e o contexto: o que aconteceu, quem, onde, quando, números, estágio, próximo passo confirmado — só o que a matéria sustenta. ' +
  'Sintetize com vocabulário e ordem próprios: nunca copie frases nem troque palavras de frases da matéria; nenhuma sequência de mais de 6 palavras igual ao texto. Atribua declarações ("segundo a Petrobras"). ' +
  'Ficha técnica e listas (dimensões, capacidades, nomes de estados ou empresas): não reproduza a frase da matéria com os mesmos números na mesma ordem — escolha só os dados essenciais e mude a estrutura (ex.: "Capaz de processar X, a unidade tem Y de comprimento"). ' +
  'Organize pela importância para quem acompanha o offshore, não na ordem da matéria. Atribua cada número e declaração a quem o informou (empresa, governo, consultoria); não junte valores de origens diferentes. ' +
  'Número seguido de unidade técnica (psi, kV, MW, GW, pés) é especificação, não quantidade: "árvores de 20 mil psi", nunca "20 mil árvores". ' +
  'Fonte em inglês: rig = sonda, drillship = navio-sonda, vessel = embarcação ou navio, player = empresa, permit/licence = licença, well completion = completação do poço, job/award = contrato ou trabalho (nunca "emprego"); nada palavra por palavra. ' +
  'Equipe que vai trabalhar no projeto ("250 employees") não é contratação nem vaga nova. ' +
  'Legendas de foto e chamadas de outras matérias ("NESTA EDIÇÃO", "Foto:", "Source:") não são fatos da notícia. ' +
  'Mais curto que a matéria; se ela tiver pouca informação, a nota é curta. Não repita frases do buddy. Sem conclusão, sem opinião, sem adjetivos promocionais.\n\n' +
  'RELACAO_OFFSHORE: "direta" = plataformas, sondas, FPSOs, navios de apoio, campos ou blocos no mar, contratos e serviços offshore, regulação de E&P, trabalhadores embarcados. ' +
  '"indireta" = energia em terra, combustíveis, refino, gás, política ou economia do petróleo. "nenhuma" = fora do setor de energia.\n\n' +
  'IMPACTO ("O que isso impacta para o offshore?"): 1 ou 2 frases afirmativas que citam um elemento concreto da matéria (unidade, campo, contrato, porto, regra, prazo) — com pelo menos um nome próprio ou número escrito exatamente como aparece na matéria, no meio da frase — e a consequência para operação, campanha, cronograma, logística, fornecedores ou produção. ' +
  'Se o efeito é indireto, diga concretamente como, sem especular ("pode elevar", "podendo gerar", "cadeia offshore" sem dizer qual). Sem impacto concreto sustentado pela matéria, devolva impacto "".\n\n' +
  'CONTEXTO VERIFICADO: quando vier depois da matéria, também é material confirmado (dados públicos da ANP, matérias anteriores do OWNews, documento oficial). Use só o que ajudar o leitor a entender ESTE fato, em no máximo um parágrafo do corpo e sem forçar: dado do Radar com atribuição ("segundo dados da ANP"), cobertura anterior com a data ("Em 30/10/2026, o OWNews noticiou que…"), documento oficial como fonte do fato. Nunca use o contexto para criar relação, consequência ou número que a matéria e o contexto não sustentam; se não ajuda, ignore. Não abra todas as notas do mesmo jeito: comece pelo que é mais importante neste fato.\n\n' +
  'FIDELIDADE (acima de tudo): o sentido de cada frase é o da matéria. Preserve oferta × demanda, escassez × excesso, alta × queda, mais × menos, antes × depois, previsto × realizado, confirmado × não confirmado e negações. ' +
  '"Não X, mas Y" / "not X but Y": o que vale é Y ("the scarcest resource is not the vessel but the people" = faltam PESSOAS). Atribua a alguém só o que essa pessoa disse; aspas só para frase que está entre aspas na matéria. ' +
  'Se a matéria anuncia uma lista ("seis práticas") e os itens não estão no texto, não invente itens. Buddy, corpo, impacto e título contam os MESMOS fatos.\n\n' +
  'Use somente fatos explícitos: nenhum número, data ou nome que não esteja no texto. Números exatamente como na matéria: não arredonde, não some, não subtraia, não converta unidades (escreva "58 mil", nunca "58 000"). ' +
  'Fale de vagas ou empregos só se a matéria informar contratação ou número de empregos. ' +
  'NUNCA escreva: "isso pode", "pode afetar", "pode impactar", "pode levar", "pode gerar", "potencial", "isso significa", "isso importa", "oportunidades", "crescimento da economia", "acompanhe", "segmento central", "reforça", "vale destacar", "em resumo", "em um movimento", "nesse contexto", "marco importante".';

/* Título publicado (Command + Check Final, 2026-10-18): o título também
   passa por validação editorial. O da fonte fica quando já é bom; o
   proposto pela IA só entra quando o original falha (inglês, Title Case,
   sensacionalismo, erro de texto) ou é tradução automática — e também
   precisa passar, sem número ou nome que não esteja na matéria. */
const TITULO_SENSACIONAL_RE = /!|\b(bomba|chocante|inacredit[aá]vel|incr[ií]vel|urgente|exclusivo|veja|confira|explode|derrete|humilha|detona|vergonha|absurdo|esc[aâ]ndalo)\b/i;
const TITULO_FUNCAO_MAIUSC_RE = /[A-Za-zÀ-ú0-9,]\s(Da|De|Do|Das|Dos|Para|Com|Em|No|Na|Nos|Nas|Por|Pelo|Pela|Ao|Aos|Sobre|Após|Entre|Contra|Que)\s/;
const TITULO_PALAVRAS_FUNCIONAIS = new Set(['para', 'pela', 'pelo', 'pelas', 'pelos', 'sobre', 'entre', 'após', 'apos', 'como', 'mais', 'menos', 'contra', 'desde', 'até', 'durante', 'pelo', 'seus', 'suas', 'esta', 'este', 'essa', 'esse', 'isso', 'onde', 'quando', 'também', 'ainda', 'muito', 'mesmo', 'mesma', 'cada', 'outro', 'outra', 'todos', 'todas', 'neste', 'nesta', 'deste', 'desta', 'perante', 'segundo']);
/* Tradução literal que passava como título (auditoria 2026-10-22):
   "Jogador de petróleo do Paquistão", "Nave de construção submarina",
   "Par de perfurações da Transocean", "permissão offshore", "Fugro, EirGrid completa". */
const TITULO_TRADUCAO_LITERAL_RE = /^emprego\b|\bjogador(a|es)?\b|\bnave\b|\bpar de perfura|\bpermiss[aã]o offshore\b|^[A-Z][\w&.-]+, [A-Z][\w&.-]+ (completa|conclui|assina|anuncia|fecha|inicia)\b/i;
function validarTituloOWNews(titulo, fonteTexto, tituloOriginal) {
  const t = sanearTextoPublicacao(String(titulo || '')).trim();
  const m = [];
  if (t.length < 20 || t.length > 160) m.push('tamanho');
  if (detectarErrosTexto(t + '.').some((e) => e !== 'frase_incompleta' && e !== 'espaco_antes_pontuacao')) m.push('erro_texto');
  if (tituloEmIngles(t)) m.push('ingles');
  if (TITULO_SENSACIONAL_RE.test(t)) m.push('sensacionalista');
  const pal = t.split(/\s+/).slice(1).filter((p) => /^[A-Za-zÀ-ú]{4,}$/.test(p));
  // Title Case: as palavras de conteúdo quase todas com inicial maiúscula
  // (nomes próprios compostos, como "Fórum Sebrae", convivem com verbos em
  // minúscula). Palavras funcionais ("para", "sobre"...) não contam — em
  // 20/10 "A Petrobrás Adia o Acostamento ... Prepara para Receber ..."
  // passava só porque "para" estava em minúscula.
  const conteudo = pal.filter((p) => !TITULO_PALAVRAS_FUNCIONAIS.has(p.toLowerCase()));
  const maiusc = conteudo.filter((p) => /^[A-ZÀ-Ú][a-zà-ú]+$/.test(p)).length;
  if (TITULO_FUNCAO_MAIUSC_RE.test(t) || (maiusc >= 4 && maiusc >= 0.85 * conteudo.length)) m.push('title_case');
  if (clicheIA(t)) m.push('cliche_ia');
  if (TITULO_TRADUCAO_LITERAL_RE.test(t)) m.push('traducao_literal');
  if (fonteTexto && numeroComUnidadeTrocada(t, fonteTexto)) m.push('numero_unidade_trocada');
  if (tituloOriginal !== undefined) {
    const base = String(tituloOriginal || '') + ' ' + String(fonteTexto || '');
    const baseMin = base.toLowerCase();
    if (!numerosSustentadosPelaFonte(t, base)) m.push('numero_sem_fonte');
    if (t.split(/\s+/).slice(1).some((p) => { const n = p.replace(/[^A-Za-zÀ-ú0-9-]/g, ''); return n.length >= 3 && /^[A-ZÀ-Ú]/.test(n) && !baseMin.includes(n.toLowerCase()) && !exonimoNaFonte(n, baseMin); })) m.push('nome_sem_fonte');
  }
  return m;
}
/* Nome geográfico em português para matéria em inglês: "Noruega" está na
   fonte como "Norway"/"Norwegian" (P0 2026-10-19 — o título correto da IA
   era reprovado e sobrava a tradução automática). Só nomes de lugar. */
const TITULO_EXONIMOS = {
  noruega: /norw/, irlanda: /ireland|irish/, 'escócia': /scotland|scottish/, reino: /united kingdom|britain|british|\buk\b/, unido: /united kingdom|britain|british|\buk\b/,
  estados: /united states|\bu\.\s?s\b|\bus\b|\busa\b/, unidos: /united states|\bu\.\s?s\b|\bus\b|\busa\b/, golfo: /gulf/, mar: /\bsea\b/, norte: /north/, sul: /south/, leste: /east/, oeste: /west/,
  'méxico': /mexic/, 'líbia': /liby/, egito: /egypt/, 'nigéria': /nigeria/, 'namíbia': /namibia/, guiana: /guyana/, 'malásia': /malaysia/, 'austrália': /australia/,
  'índia': /india/, 'japão': /japan/, coreia: /korea/, holanda: /netherlands|dutch|holland/, 'países': /netherlands|dutch/, baixos: /netherlands|dutch/,
  dinamarca: /denmark|danish/, alemanha: /german/, 'frança': /france|french/, 'itália': /ital/, espanha: /spain|spanish/, brasil: /brazil/, 'gabão': /gabon/,
  'moçambique': /mozambique/, 'vietnã': /vietnam/, singapura: /singapore/, catar: /qatar/, 'arábia': /arabia|saudi/, saudita: /saudi/, emirados: /emirates|\buae\b/,
  chipre: /cyprus/, 'grécia': /greece|greek/, turquia: /turkey|turkish|t[uü]rkiye/, 'suécia': /sweden|swedish/, 'finlândia': /finland/, 'bélgica': /belgi/, 'canadá': /canad/,
  'colômbia': /colombia/, 'áfrica': /africa/, europa: /europe/, 'ásia': /asia/, oriente: /east/, 'médio': /middle/, 'atlântico': /atlantic/, 'pacífico': /pacific/,
  'báltico': /baltic/, 'mediterrâneo': /mediterranean/
};
function exonimoNaFonte(nome, baseMin) {
  const re = TITULO_EXONIMOS[String(nome || '').toLowerCase()];
  return !!(re && re.test(baseMin));
}
function escolherTituloOWNews(original, proposto, fonteTexto, preferirProposto, endossoRepetido) {
  const mo = validarTituloOWNews(original, fonteTexto);
  const p = sanearTextoPublicacao(String(proposto || '')).trim();
  const mp = p && p !== String(original || '').trim() ? validarTituloOWNews(p, fonteTexto, original) : ['igual'];
  if (!mp.length && (mo.length || preferirProposto)) return { ok: true, titulo: p };
  // Tradução automática nunca vira título publicado, mesmo sem erro de forma
  // (P0 2026-10-19: "hit paydirt" saiu "atingem o lixo"). Sem título próprio
  // válido, a matéria não é publicada.
  // Exceção (Live Newsroom 2026-10-20): o redator, pedido duas vezes para
  // reescrever, devolveu a tradução igual — ele a endossou como português
  // natural. Vale se ela passa no mesmo gate de título.
  if (preferirProposto && endossoRepetido && mp.length === 1 && mp[0] === 'igual' && !mo.length) return { ok: true, titulo: null };
  if (preferirProposto) return { ok: false, motivos: ['titulo:traducao_automatica'].concat(mp.filter((x) => x !== 'igual').map((x) => 'titulo:' + x)) };
  if (!mo.length) return { ok: true, titulo: null };
  return { ok: false, motivos: mo.map((x) => 'titulo:' + x) };
}

function extrairJsonIA(resposta) {
  // Formato chat (gpt-oss): { choices: [{ message: { content } }] }.
  const msg = resposta && resposta.response === undefined && Array.isArray(resposta.choices) && resposta.choices[0] && resposta.choices[0].message;
  const r = msg ? msg.content : resposta && (resposta.response !== undefined ? resposta.response : resposta);
  if (r && typeof r === 'object') return r;
  const t = String(r || '').replace(/^\s*```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  try { return JSON.parse(t); } catch { /* segue */ }
  const m = t.match(/\{[\s\S]*\}/);
  if (m) { try { return JSON.parse(m[0]); } catch { /* inválido */ } }
  return null;
}
/* Gera e valida a matéria OWNews. Retorna:
   { ok:true, buddy_summary, why_it_matters, corpo, relacao } — aprovado
   { ok:false, relacao, motivos }                             — reprovado (não publicar)
   { ok:false, erro }                                         — falha técnica (tentar depois) */
// Motivos de FORMA: o texto pode ser corrigido sem mudar o fato, então vale
// uma segunda redação (mesmo gate). Ampliado em 2026-10-18 — sem_ancora e
// frase/parágrafo incompleto eram as reprovações mais comuns com a IA real e
// não ganhavam segunda chance. Escopo (fora_escopo, sem_relevancia_offshore)
// e material insuficiente nunca entram aqui.
const BUDDY_IA_MOTIVOS_REESCRITA = /copia_|parafrase_rasa|frases_1|frase_redundante|repete_|paragrafos_1|curto|longo|cliche_ia|generico|especulativo|sem_ancora|incomplet|espaco_antes|parenteses|numero_sem_fonte|unidade_trocada|nome_sem_fonte|emprego_sem_base|proibido_impacto|maior_que_fonte|sensacionalista|ingles/;
const BUDDY_IA_DICAS_REESCRITA = [
  [/escopo_contestado/, 'A matéria trata de ativo ou operação de petróleo e gás no mar (campo, polo, bloco, plataforma, sonda, FPSO, navio de apoio, poço). Classifique "relacao_offshore" pelo critério do sistema: isso é "direta"; "nenhuma" é só para assunto fora do setor de energia.'],
  [/fidelidade:/, 'A versão anterior mudou o sentido da matéria. Releia a matéria e preserve exatamente as relações (oferta × demanda, alta × queda, previsto × realizado), números, nomes e quem disse o quê.'],
  [/copia_|parafrase_rasa|frase_redundante/, 'Não reaproveite frases da matéria: reescreva com estrutura e vocabulário próprios.'],
  [/repete_/, 'Buddy, corpo e impacto devem dizer coisas diferentes; não repita o título nem o buddy no corpo.'],
  [/curto|paragrafos_1|frases_1/, 'O corpo precisa de 3 ou 4 parágrafos completos, com 2 ou 3 frases cada.'],
  [/longo|maior_que_fonte/, 'Seja mais conciso: o texto não pode ser maior que a matéria.'],
  [/incomplet/, 'Termine todas as frases e parágrafos com ponto final; nada cortado no meio.'],
  [/impacto:sem_ancora|sem_ancora/, 'No impacto, cite ao menos um nome próprio (empresa, unidade, campo, bacia, órgão) ou número que aparece na matéria.'],
  [/generico|cliche_ia|proibido_impacto/, 'Evite frases genéricas que serviriam para qualquer notícia; diga o que muda para quem trabalha no offshore com base no fato.'],
  [/numero_sem_fonte|nome_sem_fonte/, 'Use só números e nomes que aparecem na matéria.'],
  [/especulativo/, 'No impacto, não especule ("pode elevar", "podendo gerar", "cadeia offshore"): diga o efeito que a matéria sustenta (prazo, unidade, contrato, etapa) ou devolva impacto "".'],
  [/unidade_trocada/, 'Número com unidade técnica (psi, kV, MW, GW) é especificação, não quantidade: escreva "árvores de 20 mil psi", nunca "20 mil árvores".'],
  [/traducao_literal/, 'Título em português de redação: sonda, navio-sonda, embarcação, empresa, licença — nada traduzido palavra por palavra.'],
  [/emprego_sem_base/, 'Não fale em vagas, empregos ou salários se a matéria não trata disso.'],
  [/sensacionalista/, 'Tom factual, sem exclamação nem adjetivo de impacto.'],
  [/ingles/, 'Escreva tudo em português do Brasil.'],
  [/espaco_antes|parenteses/, 'Sem espaço antes de pontuação ou dentro de parênteses.'],
  [/titulo:/, 'Escreva um TÍTULO novo em português natural (não repita o título recebido), com o fato em ordem direta e só nomes e números que aparecem na matéria.']
];
/* Frases do texto gerado que o anti-cópia acusaria (mesma regra de
   trechoCopiadoDaFonte, frase a frase) — citadas na 2ª redação. */
function frasesCopiadasDaFonte(texto, fonte) {
  return q21Frases(String(texto || '').replace(/\n+/g, ' ')).filter((f) => trechoCopiadoDaFonte(f, fonte)).slice(0, 4);
}
/* Reprovação DEFINITIVA (escopo/substância: não adianta reescrever) x
   CORRIGÍVEL (forma: Buddy, impacto, corpo, título, JSON).
   Topo Fresco (2026-10-20): impacto vazio/sem relevância é falha de REDAÇÃO
   (o redator não escreveu o efeito), não prova de pauta fora do escopo —
   a P-82 (Eixos) ficou 3 dias condenada assim. Fora do escopo continua sendo
   a resposta explícita do redator (relacao_offshore = nenhuma). */
const REPROVACAO_DEFINITIVA_RE = /^(fora_escopo|sem_material)$/;
function classeReprovacao(motivos) {
  return (motivos || []).some((m) => REPROVACAO_DEFINITIVA_RE.test(m)) ? 'definitiva' : 'corrigivel';
}
function dicasReescritaIA(motivos) {
  const m = String(motivos || '');
  return BUDDY_IA_DICAS_REESCRITA.filter(([re]) => re.test(m)).map(([, d]) => '- ' + d).join('\n');
}
const SINAL_OFFSHORE_FORTE = { test: (t) => /\b(offshore|plataformas?|fpsos?|sondas?|navios? de apoio|pr[ée]-sal|po[çc]os? (de petr|de g|explorat|produtor)|subsea|perfura[çc][ãa]o|águas profundas|ultraprofundas|plsvs?|psvs?|ahts|rovs?|concess[ãa]o (de|do|dos) campos?|produ[çc][ãa]o (de|do) (petr[óo]leo|[óo]leo|g[áa]s)|barris|boe)\b/i.test(t) || /\b(Polo|POLO|Campos?|CAMPOS?|Bloco|BLOCO|Bacia|BACIA) (de |do |da )?[A-ZÀ-Ú]/.test(t) };
async function gerarCamadaEditorialIA(env, artigo, materialFonte, tentativa, opcoes) {
  if (!BUDDY_IA_ATIVO || !env || !env.AI) return { ok: false, erro: 'ia_indisponivel' };
  const t = tentativa || 1;
  const materialTodo = String(materialFonte || artigo.content || artigo.summary || '');
  // Fonte maior que a janela: o redator é avisado para não completar o que não viu ("seis práticas").
  const material = materialTodo.length > 5000 ? materialTodo.slice(0, 5000) + '\n[A MATÉRIA CONTINUA ALÉM DESTE TRECHO: não liste, resuma nem descreva o que não aparece acima.]' : materialTodo;
  // Pipeline v2: contexto verificado entra na redação e nas checagens (números/nomes do contexto valem).
  const contexto = String((opcoes && opcoes.contexto) || '').slice(0, 3500);
  const materialChecagem = contexto ? material + '\n\n' + contexto : material;
  // Índice de newsletter (legenda de foto + chamadas "NESTA EDIÇÃO"): não é
  // matéria — virou nota com a legenda tratada como fato (Eixos, 21/10).
  // Divulgação de live/programa da própria fonte também não é fato (22/10).
  if (material.length < 300 || (/\bNESTA EDI[ÇC][ÃA]O\b/i.test(material) && material.length < 900) ||
    (/\bao vivo\b/i.test(artigo.title || '') && /youtube|transmiss[ãa]o|live\b/i.test(material))) return { ok: false, relacao: null, motivos: ['sem_material'] };
  const manterTitulo = !!(opcoes && opcoes.manterTitulo);
  const errosTitulo = manterTitulo ? [] : validarTituloOWNews(artigo.title, material);
  const pedidoTitulo = errosTitulo.length
    ? '\n\nO TÍTULO acima não serve (' + errosTitulo.join(', ').replace('title_case', 'maiúsculas em todas as palavras') + '): escreva outro, com o mesmo fato.'
    : (opcoes && opcoes.tituloTraduzido ? '\n\nO TÍTULO acima é tradução automática: escreva-o em português natural, com o mesmo fato.' : '');
  let saida;
  try {
    saida = await env.AI.run(BUDDY_IA_MODELO, {
      messages: [
        { role: 'system', content: BUDDY_IA_SISTEMA },
        { role: 'user', content: 'TÍTULO: ' + String(artigo.title || '') + '\n\nMATÉRIA:\n' + material + (contexto ? '\n\n' + contexto : '') + pedidoTitulo +
          (t > 1 && artigo._fidelidade ? '\n\nA versão anterior foi BLOQUEADA por não ser fiel à fonte:\n' + artigo._fidelidade + '\nReescreva a partir da MATÉRIA, não da versão anterior.' : '') +
          (t > 1 && /titulo:(sentido|sem_entidade|numero)/.test(String(artigo._motivos || '')) && opcoes && opcoes.tituloOriginal ? '\n\nO título anterior mudou o fato. Escreva o título com a MESMA ação, a mesma empresa e os mesmos números do título original: "' + String(opcoes.tituloOriginal).slice(0, 200) + '".' : '') +
          (t > 1 ? '\n\nATENÇÃO: a versão anterior foi reprovada (' + String(tentativa && artigo._motivos || '').slice(0, 160) + '). Corrija assim:\n' + (dicasReescritaIA(artigo._motivos) || '- Reescreva com vocabulário e ordem próprios, sem frases da matéria.') +
            (artigo._trechos && artigo._trechos.length ? '\nEstas frases da versão anterior repetem a matéria; não as reaproveite, diga o fato com outra estrutura:\n' + artigo._trechos.map((f) => '« ' + f.slice(0, 220) + ' »').join('\n') : '') : '') }
      ],
      max_tokens: 1100,
      // 0,6 deixava a 2ª redação telegráfica (frases cortadas) na sonda de
      // 2026-10-18; 0,45 ainda varia o texto sem perder a forma.
      // 0,45 degenerava a saída do gpt-oss (raciocínio vazando no JSON, chaves
      // corrompidas — Live Newsroom 2026-10-20); 0,35 ainda varia o texto.
      temperature: t > 1 ? 0.35 : 0.3,
      ...BUDDY_IA_OPCOES_MODELO
    });
  } catch (e) {
    return { ok: false, erro: 'ia_erro:' + String(e && e.message || e).slice(0, 120) };
  }
  const j = extrairJsonIA(saida);
  // Saída sem a estrutura pedida (JSON inválido ou chaves corrompidas) é
  // falha técnica, não reprovação editorial. Na 2ª redação, vale a
  // reprovação da 1ª (corrigível) em vez de "vazio".
  const degenerada = !j || typeof j !== 'object' || (j.buddy === undefined && j.corpo === undefined && j.impacto === undefined && j.relacao_offshore === undefined);
  if (degenerada && t > 1) return { ok: false, relacao: null, motivos: String(artigo._motivos || 'ia_json_invalido').split(','), tentativas: t, degenerou: true };
  if (degenerada) return { ok: false, erro: 'ia_json_invalido' };
  const relacao = ['direta', 'indireta', 'nenhuma'].includes(j.relacao_offshore) ? j.relacao_offshore : null;
  // 21/11/2026: o veredito de escopo oscila entre chamadas (Brava/Polo Pescada saiu "nenhuma" e, na mesma matéria,
  // "indireta") e "fora_escopo" é reprovação DEFINITIVA de 3 dias. Com sinal offshore explícito no título ou na
  // abertura da matéria, uma segunda redação decide; a régua de escopo não muda.
  if (relacao === 'nenhuma' && t === 1 && SINAL_OFFSHORE_FORTE.test(String(artigo.title || '') + ' ' + material.slice(0, 1500))) {
    return gerarCamadaEditorialIA(env, Object.assign({}, artigo, { _motivos: 'escopo_contestado' }), materialFonte, 2, opcoes);
  }
  if (relacao === 'nenhuma') return { ok: false, relacao, motivos: ['fora_escopo'] };
  const corpo = Array.isArray(j.corpo) ? j.corpo.map((p) => String(p || '').trim()).filter(Boolean).join('\n\n') : String(j.corpo || '');
  const v = validarMateriaOWNews({ buddy_summary: String(j.buddy || ''), why_it_matters: String(j.impacto || ''), corpo }, artigo, materialChecagem);
  if (!v.ok) {
    // Uma segunda redação quando a reprovação é de forma — o gate não é
    // afrouxado, só se pede outro texto.
    if (t === 1 && v.motivos.every((m) => BUDDY_IA_MOTIVOS_REESCRITA.test(m))) {
      const trechos = frasesCopiadasDaFonte([v.buddy_summary, v.corpo, v.why_it_matters].join('\n\n'), material + '\n' + String(artigo.summary || ''));
      return gerarCamadaEditorialIA(env, Object.assign({}, artigo, { _motivos: v.motivos.join(','), _trechos: trechos }), materialFonte, 2, opcoes);
    }
    return { ok: false, relacao, motivos: v.motivos, tentativas: t };
  }
  // Acervo (retroprocessamento) mantém o título já publicado.
  const tit = manterTitulo ? { ok: true, titulo: null } : escolherTituloOWNews(artigo.title, j.titulo, materialChecagem, opcoes && opcoes.tituloTraduzido, t > 1);
  // Fidelidade do título (v2): ação, entidade e números do título ORIGINAL da fonte.
  if (tit.ok && opcoes && opcoes.tituloOriginal) {
    const fid = verificarFidelidadeTitulo(opcoes.tituloOriginal, tit.titulo || artigo.title);
    if (!fid.ok) { tit.ok = false; tit.motivos = fid.motivos; }
  }
  if (!tit.ok) {
    // Matéria aprovada e só o título falhou: uma 2ª redação com a dica do
    // título (o texto inteiro passa de novo pelo mesmo gate).
    if (t === 1) return gerarCamadaEditorialIA(env, Object.assign({}, artigo, { _motivos: tit.motivos.join(',') }), materialFonte, 2, opcoes);
    return { ok: false, relacao, motivos: tit.motivos, tentativas: t };
  }
  return { ok: true, buddy_summary: v.buddy_summary, why_it_matters: v.why_it_matters, corpo: v.corpo, titulo: tit.titulo, relacao, tentativas: t };
}

/* Arquivo interno do material da fonte (storage do BuddyIAPoller, SQLite
   do Durable Object — zero PUT em KV). Chave 'fonte:<hash da URL>'.
   Escreve só se ainda não existe: o material original nunca é sobrescrito
   pelo texto OWNews. Uso: auditoria, rastreabilidade e reprocessamento. */
async function arquivarMaterialFonte(env, hash, dados) {
  if (!env.BUDDY_IA_DO || !hash || !dados || !dados.material) return false;
  try {
    const r = await env.BUDDY_IA_DO.get(env.BUDDY_IA_DO.idFromName('global')).fetch('https://buddy-ia.interno/arquivar', {
      method: 'POST', body: JSON.stringify(Object.assign({ hash }, dados))
    });
    return r.ok;
  } catch { return false; }
}
async function lerMaterialFonte(env, hash) {
  if (!env.BUDDY_IA_DO || !hash) return null;
  try {
    const r = await env.BUDDY_IA_DO.get(env.BUDDY_IA_DO.idFromName('global')).fetch('https://buddy-ia.interno/fonte?hash=' + encodeURIComponent(hash));
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

/* ==== SELEÇÃO EDITORIAL — BRASIL PRIMEIRO (03/11/2026) ====
   O OWNews é um portal brasileiro: 13 das 14 publicações de 31/10–03/11 vieram de fontes
   internacionais e quase todas eram rotina sem relação com o Brasil (eólica europeia, GNL na
   Alemanha, plataformas no Egito). Fonte em inglês só vira matéria quando o TÍTULO mostra:
   ligação com o Brasil, acidente/tema do trabalhador, grande evento (descoberta, first oil,
   decisão de investimento, valores na casa do bilhão) ou empresa com presença forte no Brasil
   + contrato/frota/FPSO. O resto é "internacional_rotina": não baixa página, não chama IA,
   não grava nada (custo zero). Calibrado em 80 títulos reais de 27/10–03/11. */
const SEL_BRASIL = /\b(brazil|brazilian|brasil|petrobras|b[uú]zios|mero|pre-?salt|santos basin|campos basin|esp[ií]rito santo|equatorial margin|amap[aá]|foz do amazonas|south americ\w*|prio|bacalhau|sergipe|potiguar|rio de janeiro|maca[eé])\b/i;
// "strike(s) a deal/pact" é negócio, não greve (09/11: acordo de GNL nas Bahamas entrava como trabalhador).
const SEL_TRABALHADOR = /\b(fatal\w*|killed|deaths?|dies|died|missing|blowout|explosion|fire|sinks?|sank|capsiz\w*|evacuat\w*|injur\w*|crews?|workers?|seafarers?|strikes?(?!\s+(?:an?\s+)?(?:[\w-]+\s+){0,4}(?:deal|pact|agreement|accord)s?\b)|helicopters?)\b/i;
const SEL_GRANDE = /\b(discover(y|ies|s|ed)?|first (oil|gas)|start-?ups?|final investment decision|(takes?|reach(es|ed)?|sanction\w*|took) (the )?fid)\b|\$\s?\d+(\.\d+)?\s?(billion|bn)\b|\bbillion\b/i;
const SEL_EMPRESA_BR = /\b(transocean|seadrill|valaris|noble|constellation|foresea|ocyan|subsea ?7|technipfmc|sbm offshore|modec|yinson|bw offshore|saipem|dof|equinor)\b/i;
const SEL_ACAO = /\b(contracts?|awards?|wins?|won|orders?|fpsos?|fleet|backlog|drillships?|rigs?|epci)\b/i;
/* 09/11/2026: "Brasil primeiro" virou "quase só Brasil" — 278 descartes da Offshore Energy em 7 dias,
   inclusive sondas, FPU, poço seco e contratos de serviço de águas profundas, matéria de trabalho do
   leitor offshore. Internacional de PETRÓLEO E GÁS OFFSHORE com ativo + ação concreta entra (continua
   classe C, fora do índice). Eólica, cabos, comércio de GNL, hidrogênio e energia das ondas seguem fora. */
const SEL_ATIVO_OG = /\b(rigs?|drillships?|jack-?ups?|semi-?submersibles?|semisubs?|fpsos?|fpus?|fsos?|osvs?|psvs?|ahts|plsvs?|subsea|wells?|drilling|exploration|appraisal|deepwater|oil (?:and|&) gas|oil field|gas field|oilfield|block)\b/i;
const SEL_ACAO_OG = /\b(contracts?|awards?|wins?|won|lands?|secures?|nets?|job|work|deals?|stakes?|interest|acquir\w*|buys?|sells?|sheds?|keel|delivers?|delivered|dry|discover\w*|finds?|first gas|gas flows|spud\w*|extension|campaign)\b/i;
const SEL_FORA_OG = /\b(wind|cables?|interconnect\w*|grid|power links?|lng|fsrus?|hydrogen|tidal|wave energy|solar|ammonia|methanol)\b/i;
/* 21/11/2026: ainda "quase só Brasil" — em 7 dias 479 descartes de rotina, entre eles "TechnipFMC scores double offshore
   Guyana", "Subsea7 selected for deepwater tieback", "Seatrium on FPSO duty", "FPSO revamp to begin", "$960 million deal
   ... North Sea business", "Shell kicks off gas production from its deepwater project". O verbo/ativo não estava na lista.
   Mesma régua (ativo OU empresa do setor + ação concreta, sem eólica/cabo/GNL); continua classe C, fora do índice. */
const SEL_EMPRESA_OG = /\b(shell|exxonmobil|exxon|totalenergies|bp|chevron|petronas|eni|slb|halliburton|baker hughes|oceaneering|aker (?:solutions|bp)|borr drilling|seatrium|mcdermott|allseas|boskalis|fugro|tgs|enquest|harbour energy|woodside|santos|azule)\b/i;
const SEL_ATIVO_OG2 = /\b(blocks|platforms?|topsides?|tiebacks?|decommission\w*|north sea|guyana|seismic|ultra-?deepwater|(?:oil|gas) (?:project|production|discovery|business)|offshore (?:oil|gas|field|project|block)s?)\b/i;
const SEL_ACAO_OG2 = /\b(scores?|selected|picks?|taps?|hires?|charters?|revamp\w*|duty|production|online|starts?|kicks? off|completes?|completed|wraps? up|divest\w*|mergers?|joins|deals?|contracts?|awards?|wins?|secures?|acqui\w*|buys?|sells?|spud\w*|drill\w*|explor\w*)\b/i;
function selecaoInternacional(titulo) {
  const t = String(titulo || '');
  if (SEL_BRASIL.test(t)) return { publicar: true, motivo: 'brasil' };
  if (SEL_TRABALHADOR.test(t)) return { publicar: true, motivo: 'trabalhador_ou_acidente' };
  if (SEL_GRANDE.test(t)) return { publicar: true, motivo: 'grande_evento' };
  if (SEL_EMPRESA_BR.test(t) && SEL_ACAO.test(t)) return { publicar: true, motivo: 'empresa_no_brasil' };
  if (SEL_ATIVO_OG.test(t) && SEL_ACAO_OG.test(t) && !SEL_FORA_OG.test(t)) return { publicar: true, motivo: 'oleo_gas_offshore' };
  if ((SEL_ATIVO_OG.test(t) || SEL_ATIVO_OG2.test(t) || SEL_EMPRESA_OG.test(t) || SEL_EMPRESA_BR.test(t)) && (SEL_ACAO_OG.test(t) || SEL_ACAO_OG2.test(t)) && !SEL_FORA_OG.test(t)) return { publicar: true, motivo: 'oleo_gas_offshore' };
  // 26/12/2026 (Oliver: "abra mais o filtro"): qualquer título internacional de petróleo e gás
  // offshore (mesmo vocabulário da allow-list da imprensa em inglês) entra, mesmo sem verbo de
  // contrato/ação. Continuam fora: eólica, cabos, GNL, hidrogênio, ondas, solar (SEL_FORA_OG) e
  // aviso corporativo de resultado/assembleia/webcast. Segue classe C (fora do índice no portal)
  // e passa pelo mesmo gate de IA, fidelidade e duplicidade de sempre.
  if (noticiaRelevanteImprensaEn(t) && !SEL_FORA_OG.test(t) && !SEL_AVISO_CORPORATIVO.test(t)) return { publicar: true, motivo: 'oleo_gas_offshore_amplo' };
  return { publicar: false, motivo: 'internacional_rotina' };
}
const SEL_AVISO_CORPORATIVO = /\b(earnings|results|quarter(ly)?|q[1-4]|half[- ]year|annual (general )?meeting|agm|annual report|dividends?|webcast|conference call|share buy-?backs?|investor (day|presentation))\b/i;
/* Classe editorial (interna, nunca exibida): A = fonte oficial/primária brasileira; B = imprensa
   brasileira ou internacional com ligação com o Brasil; C = internacional publicada (fica fora do
   índice no portal — noticiaNoIndice); D = não publicada. */
const FONTES_OFICIAIS_BR = new Set(['ANP', 'Petrobras', 'PPSA', 'MME', 'EPE', 'Marinha do Brasil', 'ANTAQ', 'IBAMA']);
function classeEditorial(fonte, tituloOriginal) {
  if (FONTES_OFICIAIS_BR.has(fonte)) return 'A';
  if (!FONTES_IDIOMA_EN.has(fonte)) return 'B';
  return selecaoInternacional(tituloOriginal).motivo === 'brasil' ? 'B' : 'C';
}

/* ==== TRIAGEM EDITORIAL DE ESCOPO (Quality First 1.0, 21/12/2026) ====
   Cópia da régua de producao-ownews-git/acervo/triagem.js (o portal usa a mesma para o índice);
   tests/triagem_test.mjs confere que as duas cópias são idênticas e roda os casos reais da auditoria.
   Aqui ela roda ANTES de publicar: grava o veredito no score_reason (rastreável) e retém na fila
   /revisao o que pede olho humano (ANP de outro país; release promocional). Sem ligação com o Brasil
   a notícia internacional continua publicada — o portal só não a indexa. */
const triSa = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Ligação com o offshore brasileiro: país, operadora/órgão brasileiro, bacias, campos e polos.
const TRI_LIGACAO_BRASIL_RE = /\bbrasil|brasileir|petrobras|\banp\b|\bppsa\b|\bmme\b|\bepe\b|pre-?sal|bacias? (?:de |do |da )?(?:campos|santos|espirito santo|sergipe|alagoas|potiguar|pelotas|ceara|barreirinhas|para-maranhao|foz do amazonas|camamu|jequitinhonha|cumuruxatiba|reconcavo|solimoes|parnaiba)|margem equatorial|foz do amazonas|macae|rio de janeiro|niteroi|buzios|\bmero\b|\bprio\b|sapinhoa|\blibra\b|\btupi\b|guanabara|amapa|bacalhau|\batapu\b|\bsepia\b|itapu|marlim|roncador|jubarte|parque das baleias|papa-terra|albacora|\bpeoni|\bfrade\b|polvo|peregrino/g;
// Sinais de que "ANP" é a autoridade de outro país: aí a sigla não conta como Brasil.
const TRI_ANP_ESTRANGEIRA_RE = /timor|autoridade nacional do petroleo|\banpg\b|angola|national petroleum authority/;
// País/região estrangeira no TÍTULO: só então uma fonte brasileira precisa provar a ligação no texto.
const TRI_EXTERIOR_RE = /\b(guiana|suriname|golfo do mexico|golfo dos eua|mar do norte|noruega|norueg\w*|reino unido|britanic\w*|escocia|angola|namibia|nigeria|mocambique|timor|australia|malasia|indonesia|india|china|chines\w*|japao|coreia|arabia saudita|saudi|catar|emirados|oriente medio|golfo persico|ormuz|iran\w*|irania\w*|teera|israel|egito|libia|argelia|africa\w*|europ\w*|uniao europeia|eua|estados unidos|texas|canada|mexico|argentin\w*|vaca muerta|venezuela|trinidad|uruguai|chile|colombia|equador|turquia|russia|ucrania|chipre|grecia|italia|holanda|dinamarca|alemanha|franca|espanha|portugal|singapura|vietna|filipinas|tailandia|bahamas|gabao|gana|senegal|costa do marfim|congo|guine|sudeste asiatico|asia)\b/;
// Relevância internacional substancial para quem trabalha embarcado (vale sem o Brasil).
const TRI_RELEVANCIA_TRABALHO_RE = /\b(acidente\w*|explos\w*|incendio\w*|vazamento\w*|naufrag\w*|afund\w*|resgat\w*|mortes?|mort[oa]s?|feridos?|desaparecid\w*|evacua\w*|tripula\w*|trabalhador\w*|marit(?:imo|imos)s? embarcad\w*|seguranca operacional|blowout|greve)\b/;
// Prévia datada: o título anuncia algo que vai acontecer em dias.
const TRI_PREVIA_RE = /\b(nest[ae] (?:segunda|terca|quarta|quinta|sexta|sabado|domingo)(?:-feira)?|na proxima (?:segunda|terca|quarta|quinta|sexta|semana)|amanha|sera realizad[oa]|serao realizad[oa]s|acontece (?:nesta|neste|amanha|hoje)|comeca (?:nesta|neste|amanha|hoje)|vai revelar|vao revelar)\b/;
// Release promocional: lançamento de produto/serviço, prêmio, chegada ao mercado. Órgão oficial brasileiro
// não entra. "Participa de evento" já é tratado como evento (noticiaNoEscopo).
const TRI_RELEASE_RE = /\b(lanca|lancam|patrocina|vence premio|recebe premio|premiad[oa]|chega ao mercado|inaugura escritorio|apresenta (?:solucao|tecnologia|portfolio|novidades))\b/;
// Declaração de executivo/autoridade: só sinaliza (muitas trazem fato novo — ANP cobrando a Petrobras).
const TRI_DECLARACAO_RE = /^[^:]{0,80}\b(diz|afirma|avalia|defende|destaca|ressalta|aponta|reforca|comemora|celebra|elogia|acredita)\b/;

const TRI_FONTES_INTERNACIONAIS = new Set(['Offshore Energy', 'Marine Technology News', 'Transocean', 'SBM Offshore', 'OE Digital', 'World Oil']);
const TRI_FONTES_OFICIAIS_BR = new Set(['ANP', 'Petrobras', 'PPSA', 'MME', 'EPE', 'Marinha do Brasil', 'ANTAQ', 'IBAMA']);

function triOcorrencias(texto) {
  let t = triSa(texto);
  if (TRI_ANP_ESTRANGEIRA_RE.test(t)) t = t.replace(/\banp\b/g, ' ');
  return t.match(TRI_LIGACAO_BRASIL_RE) || [];
}

/* Entrada: o texto PRÓPRIO da matéria (título, corpo, Buddy). O bloco de impacto (why_it_matters) é
 * análise da IA e NUNCA conta como evidência — não é aceito aqui. */
function triagemEditorial({ titulo, corpo, buddy, fonte }) {
  const tt = triSa(titulo);
  const noTitulo = triOcorrencias(titulo);
  const noTexto = triOcorrencias(String(corpo || '') + '\n' + String(buddy || ''));
  // Forte: o título já é sobre o Brasil, ou o texto volta ao Brasil em dois pontos distintos.
  // Uma única menção no corpo é incidental (sócio minoritário, comparação, nota de rodapé).
  const ligacao = noTitulo.length ? 'forte' : new Set(noTexto).size >= 2 || noTexto.length >= 3 ? 'forte' : noTexto.length ? 'incidental' : 'nenhuma';
  const anpEstrangeira = TRI_ANP_ESTRANGEIRA_RE.test(triSa(titulo + ' ' + corpo + ' ' + buddy)) && /\banp\b/.test(triSa(titulo + ' ' + corpo + ' ' + buddy));
  const internacional = TRI_FONTES_INTERNACIONAIS.has(fonte);
  const exterior = TRI_EXTERIOR_RE.test(tt);
  const relevanciaTrabalho = TRI_RELEVANCIA_TRABALHO_RE.test(tt.replace(/\b(?:nao|un)[ -]?tripulad\w*|unmanned|uncrewed/g, ' '));
  const previa = TRI_PREVIA_RE.test(tt);
  const oficial = TRI_FONTES_OFICIAIS_BR.has(fonte);
  const release = !oficial && TRI_RELEASE_RE.test(tt);
  const declaracao = TRI_DECLARACAO_RE.test(tt);
  const motivos = [];
  const precisaProvarBrasil = internacional || exterior;
  if (precisaProvarBrasil && ligacao !== 'forte' && !relevanciaTrabalho) motivos.push(ligacao === 'incidental' ? 'ligacao_brasil_incidental' : 'sem_ligacao_brasil');
  if (previa) motivos.push('previa_datada');
  // Revisão humana antes de publicar: ANP de outro país sem outra ligação; release promocional de fonte
  // brasileira não oficial sem fato do offshore brasileiro (o internacional sem Brasil já fica fora do índice).
  const revisar = anpEstrangeira && ligacao !== 'forte' ? 'anp_estrangeira'
    : release && !internacional && !exterior && ligacao !== 'forte' ? 'release_promocional' : null;
  return { indexavel: motivos.length === 0, motivos, revisar, ligacao, anpEstrangeira, exterior, relevanciaTrabalho, previa, release, declaracao };
}
/* ==== TRIAGEM EDITORIAL: FIM ==== */

/* ==== PIPELINE EDITORIAL v2 — PACOTE DE CONTEXTO (04/11/2026) ====
   Antes da redação, monta um pacote com o que dá para VERIFICAR: documento oficial citado pela
   matéria (fonte primária), dados do Radar Offshore sobre a unidade/campo/operador citado (entidade
   exata, ANP) e matérias anteriores do OWNews sobre a MESMA entidade (do banco, nunca da memória da
   IA). Nada disso é obrigatório: sem contexto verificável, a nota segue só com a fonte — e o valor
   editorial fica baixo (fora do índice). Custo máximo: 3 subrequests por pauta nova. */
const DOMINIOS_PRIMARIOS = ['petrobras.com.br', 'ppsa.gov.br', 'anp.gov.br', 'epe.gov.br', 'ibama.gov.br', 'equinor.com', 'shell.com', 'sbmoffshore.com', 'modec.com', 'subsea7.com', 'seadrill.com', 'transocean.com', 'prio3.com.br', 'ocyan.com.br'];
function dominioPrimario(host) {
  const h = String(host || '').toLowerCase().replace(/^www\./, '');
  return /(^|\.)(gov|mil|leg|jus)\.br$/.test(h) || DOMINIOS_PRIMARIOS.some((d) => h === d || h.endsWith('.' + d));
}
/* Links do CORPO da matéria para documento oficial (não home, não rede social, não o próprio site). */
function extrairLinksPrimarios(html, urlBase) {
  let hostBase = '';
  try { hostBase = new URL(urlBase).hostname.replace(/^www\./, ''); } catch {}
  const area = String(html || '').replace(/<(nav|header|footer|aside)[\s\S]*?<\/\1>/gi, ' ');
  const vistos = new Set(), out = [];
  for (const m of area.matchAll(/<a\s[^>]*href="(https?:\/\/[^"#]+)"/gi)) {
    let u; try { u = new URL(m[1].replace(/&amp;/g, '&')); } catch { continue; }
    const h = u.hostname.replace(/^www\./, '');
    if (h === hostBase || !dominioPrimario(h) || u.pathname.split('/').filter(Boolean).length < 2 || vistos.has(u.href)) continue;
    if (/\.(jpg|jpeg|png|gif|webp|zip)$/i.test(u.pathname) || /(facebook|twitter|linkedin|instagram|youtube|whatsapp)/i.test(h)) continue;
    vistos.add(u.href); out.push(u.href);
    if (out.length >= 2) break;
  }
  return out;
}

// Liga/desliga o pipeline v2 na coleta (a rota /admin/simular-pauta usa sempre).
const PIPELINE_V2_ATIVO = false;
const RADAR_CONTEXTO_URL = 'https://ownews.com.br/radar-offshore/api/contexto';
const semAcento = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function classeFonte(fonte, tituloOriginal) {
  if (FONTES_OFICIAIS_BR.has(fonte)) return 'OFFICIAL_BR';
  if (!FONTES_IDIOMA_EN.has(fonte)) return 'PRESS_BR';
  return selecaoInternacional(tituloOriginal).motivo === 'brasil' ? 'INTL_BR' : 'INTL';
}
/* Termo para achar a MESMA entidade no acervo: "Petrobras 71 (P-71)" → "P-71"; campo/FPSO pelo nome. */
function termoEntidade(e) {
  if (!e || (e.tipo !== 'Unidade' && e.tipo !== 'Campo' && e.tipo !== 'Sonda')) return null;
  const p = /\((P-\d{1,3})\)/.exec(e.nome);
  const t = p ? p[1] : String(e.nome || '').trim();
  return t.length >= 4 ? t : null;
}
async function montarPacoteContexto(env, p) {
  const pac = { fonte_classe: classeFonte(p.fonte, p.tituloOriginal), radar: [], radar_base: null, historico: [], primaria: null };
  const g = p.gasto || { n: 0 };
  try {
    g.n++;
    const r = await fetch(RADAR_CONTEXTO_URL + '?t=' + encodeURIComponent(String(p.titulo || '').slice(0, 300)) + '&r=' + encodeURIComponent(String(p.resumo || '').slice(0, 500)), { signal: AbortSignal.timeout(5000) });
    const j = r.ok ? await r.json() : null;
    if (j && Array.isArray(j.entidades)) { pac.radar = j.entidades.slice(0, 3); pac.radar_base = j.atualizado_em || null; }
  } catch { /* sem Radar, sem contexto do Radar */ }
  const termos = [...new Set(pac.radar.map(termoEntidade).filter(Boolean))].slice(0, 3);
  if (termos.length && env.SUPABASE_URL) {
    try {
      g.n++;
      const desde = new Date(Date.now() - 365 * 86400000).toISOString();
      const ou = termos.map((t) => 'title.ilike.*' + t.replace(/[*,()]/g, ' ') + '*').join(',');
      const r = await fetch(`${env.SUPABASE_URL}/rest/v1/articles?select=id,title,created_at,original_url&status=eq.published&buddy_source=eq.ownews&created_at=gte.${encodeURIComponent(desde)}&or=(${encodeURIComponent(ou)})&order=created_at.desc&limit=6`, { headers: supabaseHeaders(env) });
      const l = r.ok ? await r.json() : [];
      // Relação forte: o título anterior cita a entidade como palavra inteira.
      const casa = (titulo) => termos.some((t) => new RegExp('(^|[^\\p{L}\\d])' + semAcento(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\p{L}\\d])', 'u').test(semAcento(titulo)));
      pac.historico = (Array.isArray(l) ? l : []).filter((a) => a.original_url !== p.url && casa(a.title)).slice(0, 3)
        .map((a) => ({ id: a.id, titulo: a.title, data: String(a.created_at).slice(0, 10) }));
    } catch { /* sem histórico */ }
  }
  if (!FONTES_OFICIAIS_BR.has(p.fonte) && (p.linksPrimarios || []).length) {
    try {
      g.n++;
      const html = await baixarPagina(p.linksPrimarios[0]);
      const txt = String(extrairConteudoMateria(html) || '').replace(/\s+/g, ' ').trim();
      if (txt.length >= 300) pac.primaria = { url: p.linksPrimarios[0], texto: txt.slice(0, 1500) };
    } catch { /* documento oficial fora do ar: segue sem ele */ }
  }
  return pac;
}
const dataBrCurta = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
function blocoContextoRedacao(pac) {
  if (!pac) return '';
  const l = [];
  for (const e of pac.radar) l.push(`- Radar Offshore do OWNews (dados públicos da ANP${pac.radar_base ? ', base de ' + dataBrCurta(pac.radar_base) : ''}) — ${e.tipo} ${e.nome}: ${(e.dados || []).join('; ')}.`);
  for (const h of pac.historico) l.push(`- Em ${dataBrCurta(h.data)}, o OWNews publicou: "${h.titulo}".`);
  if (pac.primaria) l.push(`- Documento oficial citado pela matéria (${(() => { try { return new URL(pac.primaria.url).hostname; } catch { return 'fonte oficial'; } })()}): ${pac.primaria.texto}`);
  return l.length ? 'CONTEXTO VERIFICADO PELO OWNEWS (use só o que ajudar a entender o fato):\n' + l.join('\n') : '';
}

/* Fidelidade do título: ação, entidade e números do título da fonte precisam sobreviver à tradução/
   reescrita. "Shell sheds stake" → "por perda de participação" (03/11) reprovaria aqui. */
const ACOES_TITULO = {
  venda: /\b(sells?|selling|sold|sheds?|shedding|divests?|divesting|offloads?|offloading|vende\w*|venda|desinvest\w*)\b/,
  compra: /\b(acquires?|acquired|buys?|bought|purchases?|compra\w*|adquir\w*|aquisi[cç][aã]o)\b/,
  contrato: /\b(wins?|won|awards?|awarded|secures?|lands?|nets?|contracts?|orders?|contrat\w*|conquist\w*|venc\w*|garant\w*|fecha\w*|encomend\w*)\b/,
  inicio: /\b(starts?|started|begins?|kicks? off|first (oil|gas)|start-?up|inici\w*|come[cç]\w*|entra em (opera|produ)\w*|primeiro (óleo|oleo|gás|gas))\b/,
  descoberta: /\b(discover\w*|finds?|found|hits? paydirt|descobr\w*|descoberta|encontr\w*)\b/,
  negativo: /\b(loss|loses?|losing|lost|dry|cancels?|halts?|suspends?|abandons?|perd\w*|seco|cancel\w*|suspend\w*|interromp\w*|abandon\w*)\b/,
};
const ACOES_CONTRARIAS = [['venda', 'compra'], ['venda', 'negativo'], ['inicio', 'negativo'], ['descoberta', 'negativo'], ['contrato', 'negativo']];
function acoesTitulo(t) { const x = semAcento(t); return Object.keys(ACOES_TITULO).filter((k) => ACOES_TITULO[k].test(x)); }
function verificarFidelidadeTitulo(original, final) {
  const o = acoesTitulo(original), f = acoesTitulo(final), motivos = [];
  for (const [a, b] of ACOES_CONTRARIAS) {
    if ((o.includes(a) && !o.includes(b) && f.includes(b) && !f.includes(a)) || (o.includes(b) && !o.includes(a) && f.includes(a) && !f.includes(b))) motivos.push('titulo:sentido_' + a + '_' + b);
  }
  // Nomes próprios do título da fonte (inclusive a 1ª palavra, quando é nome): pelo menos um precisa
  // estar no título final. Adjetivo pátrio vale pelo radical ("Australian" → "Austrália"); siglas EN → PT.
  const GENERICAS = /^(The|And|For|With|From|After|Into|Over|Its|New|First|Four|Two|Three|North|South|East|West|Offshore|Oil|Gas|Fatal|Search|How|Why|What|Global|UK|US)$/;
  const SIGLAS = { lng: 'gnl', flng: 'gnl', fsru: 'fsru', fpso: 'fpso', epci: 'epci', fid: 'decisao' };
  const nomes = String(original || '').split(/\s+/).map((w) => w.replace(/[^\p{L}\d&-]/gu, '')).filter((w) => /^\p{Lu}[\p{L}\d&-]{2,}$/u.test(w) && !GENERICAS.test(w));
  const fn = semAcento(final);
  // Lugares mudam de grafia na tradução ("Gabon" → "Gabão", "Australian" → "Austrália"): radical.
  const palavrasFinal = fn.split(/[^a-z0-9]+/).filter(Boolean);
  const presente = (n) => { const k = semAcento(n); return fn.includes(SIGLAS[k] || k) || (k.length >= 5 && palavrasFinal.some((w) => w.length >= 4 && w.slice(0, 3) === k.slice(0, 3) && Math.abs(w.length - k.length) <= 3)); };
  if (nomes.length && !nomes.some(presente)) motivos.push('titulo:sem_entidade');
  // Números do título final precisam existir no título da fonte (ou no material, conferido pelo gate).
  const nums = (t) => (String(t || '').match(/\d+(?:[.,]\d+)?/g) || []).map((n) => n.replace(',', '.'));
  const no = nums(original);
  if (no.length && nums(final).some((n) => !no.includes(n) && !no.some((x) => Math.abs(parseFloat(x) - parseFloat(n)) < 1e-9))) motivos.push('titulo:numero_diferente');
  return { ok: !motivos.length, motivos };
}

/* Valor editorial (controle de qualidade, não SEO): mede o que a nota ENTREGA, não a origem.
   HIGH = usou contexto verificável (Radar com dado, cobertura anterior, documento oficial).
   MEDIUM = fato oficial brasileiro, ou grande evento/acidente/urgência (curto, mas relevante).
   LOW = uma fonte parafraseada e nada mais → publicada fora do índice. Imagem não conta. */
function avaliarValorEditorial({ pacote, corpo, fonte, tituloOriginal }) {
  const c = semAcento(corpo);
  const usouRadar = !!pacote && pacote.radar.some((e) => {
    const nome = semAcento(termoEntidade(e) || e.nome);
    const numeros = (e.dados || []).join(' ').match(/\d+(?:,\d+)?/g) || [];
    return c.includes(nome) && numeros.some((n) => n.length >= 2 && c.includes(n));
  });
  const usouHistorico = !!pacote && pacote.historico.length > 0 && /ownews (ja )?(noticiou|publicou|informou|mostrou|registrou)/.test(c);
  const usouPrimaria = !!pacote && !!pacote.primaria;
  const urgente = /\b(acidente|explos|incendio|vazamento|morte|fatal|resgate|desaparec)/.test(semAcento(corpo).slice(0, 400));
  const sel = FONTES_IDIOMA_EN.has(fonte) ? selecaoInternacional(tituloOriginal).motivo : null;
  const valor = (usouRadar || usouHistorico || usouPrimaria) ? 'HIGH'
    : (FONTES_OFICIAIS_BR.has(fonte) || urgente || sel === 'grande_evento' || sel === 'trabalhador_ou_acidente') ? 'MEDIUM' : 'LOW';
  return { valor, usou: { radar: usouRadar, historico: usouHistorico, primaria: usouPrimaria } };
}

/* ==== BARREIRA DE FIDELIDADE À FONTE (P0 03/11/2026) ====
   Caso real: "the scarcest resource is often not the vessel but the people" virou "a disponibilidade
   de tripulação qualificada supera a oferta de embarcações" no corpo, enquanto o Buddy dizia
   "escassez" — o gate conferia cópia, números e nomes, mas nada comparava SENTIDO com a fonte.
   A fonte é a autoridade: título, Buddy, corpo e impacto são conferidos contra o material da fonte
   (nunca um contra o outro só). 1) Regras determinísticas onde uma palavra inverte o fato (oferta ×
   demanda, alta × queda, previsto × realizado, confirmou × não confirmou, milhão × bilhão), custo
   zero. 2) Uma checagem semântica com IA (mesmo modelo, 1 chamada) só para quem passou em tudo.
   BLOCK = não publica; falha do verificador = não publica (falha técnica, tenta na próxima coleta). */
// Escassez/excesso só contam quando falam de um RECURSO (gente, embarcação, combustível, capacidade):
// "falta de regulamentação" não é escassez de oferta. Auditoria do acervo (03/11) mostrou o falso positivo.
const FID_RECURSO = '(mao de obra|profissiona\\w*|trabalhador\\w*|tripula\\w*|oficia\\w*|pessoa\\w*|pessoal|marit\\w*|embarca\\w*|navios?|sondas?|rigs?|vessels?|crews?|people|workers?|officers?|seafarers?|labou?r|staff|talent|gas|petroleo|oleo|oil|diesel|combust\\w*|fuel|capacidade|capacity|oferta|supply|equipament\\w*|equipment|insumos?)';
const FID_ESCASSEZ_RE = new RegExp('\\b(?:(?:escassez|falta|faltam|deficit|carencia|shortages?|lack|shortfalls?|scarcity)\\s(?:de |do |da |of |em )?(?:\\S+\\s){0,2}?' + FID_RECURSO + '\\b|scarce|scarcest|escass[oa]s?|hard(?:er|est)? to (?:find|replace|fill)|sobra(?:m)? (?:de )?demanda|excesso de demanda|demanda reprimida|undersupplied|tight supply)');
const FID_EXCESSO_RE = new RegExp('\\b(?:(?:excesso|sobra|sobram|excedente|surplus|oversupply|glut|abundancia|abundance)\\s(?:de |do |da |of |in )?(?:\\S+\\s){0,2}?' + FID_RECURSO + '\\b|sobreoferta|oversupplied|excess (?:capacity|supply))');
// "X supera Y": quem está à esquerda de "supera" é o que sobra. Demanda/necessidade maior = escassez;
// oferta/disponibilidade maior (de qualquer coisa: "disponibilidade de tripulação supera a oferta de
// embarcações") = excesso.
const FID_COMPARA_RE = /\b(demanda|procura|necessidade|oferta|disponibilidade|demand|supply|availability)\b[^.;]{0,60}?\b(?:supera\w*|excede\w*|ultrapassa\w*|(?:e|é) maior (?:do )?que|exceeds?|outstrips?|outpaces?|is (?:higher|greater) than)\b/g;
const FID_LADO = (w) => /^(demanda|procura|necessidade|demand)$/.test(w) ? 'D' : 'O';
function fidPolaridade(t) {
  const x = semAcento(t);
  let esc = FID_ESCASSEZ_RE.test(x), exc = FID_EXCESSO_RE.test(x.replace(/sobra(m)? (de )?demanda|excesso de demanda/g, ''));
  for (const m of x.matchAll(FID_COMPARA_RE)) { if (FID_LADO(m[1]) === 'D') esc = true; else exc = true; }
  return { esc, exc };
}
const FID_ALTA = /\b(cresc\w*|aument\w*|subi\w*|sobe\w*|alta|avanc\w*|expan\w*|elev\w*|ganh\w*|rose|rise\w*|increas\w*|grew|grow\w*|gain\w*|higher|up|jump\w*|climb\w*)\b/g;
const FID_QUEDA = /\b(caiu|cai|caem|queda|recu\w*|reduz\w*|redu[cç]\w*|diminu\w*|baix\w*|retra\w*|cede\w*|perd\w*|fell|fall\w*|declin\w*|drop\w*|down|decreas\w*|lower\w*|slump\w*|shrank|eased)\b/g;
function fidDirecoesPct(t) {
  // Percentual → direção da palavra MAIS PRÓXIMA antes dele, no mesmo trecho (até 40 caracteres).
  const out = [], x = semAcento(t);
  for (const m of x.matchAll(/(\d+(?:[.,]\d+)?)\s?(%|por cento|percent)/g)) {
    const antes = x.slice(Math.max(0, m.index - 40), m.index).split(/[.;]|, (?:enquanto|while|e o|and)/).pop();
    const ult = (re) => { let k = -1; for (const a of antes.matchAll(re)) k = a.index; return k; };
    const a = ult(FID_ALTA), q = ult(FID_QUEDA);
    if (a >= 0 || q >= 0) out.push({ n: parseFloat(m[1].replace(',', '.')), d: q > a ? 'queda' : 'alta' });
  }
  return out;
}
const FID_MAG = { mil: 1e3, thousand: 1e3, k: 1e3, milhao: 1e6, milhoes: 1e6, mi: 1e6, million: 1e6, millions: 1e6, mn: 1e6, m: 1e6, mm: 1e6, bilhao: 1e9, bilhoes: 1e9, bi: 1e9, billion: 1e9, billions: 1e9, bn: 1e9, b: 1e9, trilhao: 1e12, trilhoes: 1e12, tri: 1e12, trillion: 1e12, tn: 1e12 };
function fidValores(t) {
  // Valores com ordem de grandeza ("US$ 1,45 bilhão", "$500 million", "4,711 MMbbl/d"): as duas
  // leituras do separador (PT e EN), para comparar fonte EN com texto PT.
  const vs = [], x = semAcento(t);
  // "$1-billion" (hífen) também conta (09/11: "primeiro gás" bloqueado por falso positivo).
  for (const m of x.matchAll(/(\d{1,3}(?:[.,]\d{3})*(?:[.,]\d+)?|\d+(?:[.,]\d+)?)(?:\s?|-)(?:(mil|thousand|milhao|milhoes|million|millions|mn|bilhao|bilhoes|billion|billions|bn|bi|trilhao|trilhoes|trillion|tn|tri)\b|(mm)(?=bbl|bpd|boe|btu))/g)) {
    const mag = FID_MAG[m[2] || m[3]] || 1, s = m[1];
    const pt = parseFloat(s.replace(/\./g, '').replace(',', '.')), en = parseFloat(s.replace(/,/g, ''));
    vs.push({ txt: m[0], mag, vals: [...new Set([pt * mag, en * mag].filter(Number.isFinite))] });
  }
  return vs;
}
// Na FONTE também valem: número por extenso com separador de milhar ("20,000 psi", "1.686.000") e
// moeda abreviada ("$3m", "US$5bn", "£24.5m"). Número curto sem grandeza ("500") não conta, para não
// mascarar troca de milhão por bilhão.
function fidValoresFonte(t) {
  const out = fidValores(t).flatMap((v) => v.vals), x = semAcento(t);
  // "a billion dollars", "one million" (por extenso, sem algarismo).
  for (const m of x.matchAll(/\b(?:a|one|um|uma)\s+(thousand|million|billion|trillion|mil|milhao|bilhao|trilhao)\b/g)) out.push(FID_MAG[m[1]] || 0);
  for (const m of x.matchAll(/(?<![\d.,])(\d{1,3}(?:[.,]\d{3})+)(?![\d.,]?\d)/g)) { const s = m[1]; out.push(parseFloat(s.replace(/[.,]/g, ''))); }
  // Unidades do setor: 140 kboe/d, 1 mtpa, 3 tcf, 13 bcm.
  for (const m of x.matchAll(/(\d+(?:[.,]\d+)?)\s?(k(?=boe|bbl|bpd|b\/d|t\b)|mtpa|mmtpa|mt\b|tcf|bcf|bcm|mmscfd|mmcf)/g)) {
    const mag = m[2] === 'k' ? 1e3 : /^(mtpa|mt|mmtpa)$/.test(m[2]) ? 1e6 : m[2] === 'tcf' ? 1e12 : /^(bcf|bcm)$/.test(m[2]) ? 1e9 : 1e6;
    for (const v of [parseFloat(m[1].replace(',', '.')), parseFloat(m[1].replace(/,/g, ''))]) if (Number.isFinite(v)) out.push(v * mag);
  }
  // Faixa com a grandeza só no fim: "$50 and $100 million", "160-175 kboe/d", "entre 10 e 30 milhões".
  for (const m of x.matchAll(/(\d+(?:[.,]\d+)?)\s?(?:-|–|to|and|a|e)\s?(?:us\$|r\$|\$)?\s?(\d+(?:[.,]\d+)?)\s?(mil|thousand|milhoes|million|millions|mn|bilhoes|billion|billions|bn|k(?=boe|bbl|bpd)|mtpa)\b/g)) {
    const mag = FID_MAG[m[3]] || (m[3] === 'k' ? 1e3 : m[3] === 'mtpa' ? 1e6 : 1);
    for (const v of [parseFloat(m[1].replace(',', '.')), parseFloat(m[1].replace(/,/g, ''))]) if (Number.isFinite(v)) out.push(v * mag);
  }
  for (const m of x.matchAll(/(?:us\$|r\$|\$|£|€|usd|nok|eur)\s?(\d+(?:[.,]\d+)?)\s?(k|m|mn|b|bn)\b/g)) {
    const mag = { k: 1e3, m: 1e6, mn: 1e6, b: 1e9, bn: 1e9 }[m[2]];
    for (const v of [parseFloat(m[1].replace(',', '.')), parseFloat(m[1].replace(/,/g, ''))]) if (Number.isFinite(v)) out.push(v * mag);
  }
  return out;
}
const FID_REALIZADO = /\b(iniciou|iniciaram|iniciad[oa]s?|comecou|comecaram|entrou em (?:operacao|producao)|entraram em|concluiu|concluiram|inaugurou|started|began|commenced|completed|kicked off|reached|achieved|entered (?:production|service|operation)|came on ?stream)\b/;
const FID_FUTURO = /\b(preve\w*|previst\w*|previsao|deve|devem|devera|planej\w*|pretend\w*|programad\w*|previst\w*|expected|expects?|will|plans?|planned|scheduled|due|targets?|targeting|aims?|is set to|anticipat\w*|until|ate)\b/;
const FID_NEG_CONF = /\b(nao (confirm\w*)|nunca confirm\w*|sem confirmacao|did not confirm|has not confirmed|have not confirmed|declined to confirm|would not confirm|unconfirmed|not (yet )?confirmed)\b/;
// "iniciou ... em 2027": verbo de fato consumado colado ao ano (até 40 caracteres, sem "previsto/prazo/
// cronograma" no meio). Na fonte, olha o que vem antes do mesmo ano.
const FID_REAL_ANO = new RegExp(FID_REALIZADO.source + '([^.;]{0,40}?)\\b(20\\d\\d)\\b', 'g');
// Atribuição: "X afirmou / segundo X" quando a fonte diz que X NÃO comentou (P0 03/11, teste controlado).
const FID_ATRIB_RE = /(?:\b(?:[Ss]egundo|[Dd]e acordo com|[Cc]onforme)\s+(?:o|a|os|as)?\s*([A-ZÀ-Ú][\wÀ-ú&.-]+(?:\s+[A-ZÀ-Ú][\wÀ-ú&.-]+){0,3})|([A-ZÀ-Ú][\wÀ-ú&.-]+(?:\s+[A-ZÀ-Ú][\wÀ-ú&.-]+){0,3})\s+(?:afirmou|afirma|disse|diz|declarou|informou|explicou|destacou|ressaltou|garantiu|confirmou|avalia|avaliou|prev[eê]))/g;
function fidAtribuicoes(t) {
  return [...String(t || '').matchAll(FID_ATRIB_RE)].map((m) => (m[1] || m[2]).replace(/^(A|O|As|Os|Em|No|Na|Para)\s+/, '').trim()).filter((n) => n.length >= 3);
}
function fidFrases(t) { return semAcento(t).split(/(?<=[.!?;])\s+|\n+/).filter(Boolean); }

/* Regras determinísticas. Devolve problemas {tipo, campo, trecho, motivo} — motivo legível. */
function verificarRelacoesFonte(fonte, campos) {
  // Fonte arquivada pode ter entidades HTML ("milh&otilde;es" — Eixos): decodifica antes de comparar.
  const F = decodeHtml(String(fonte || '')), fp = fidPolaridade(F), fx = semAcento(F), problemas = [];
  const fPct = fidDirecoesPct(F), fVal = fidValoresFonte(F), fFrases = fidFrases(F);
  for (const [campo, txt] of Object.entries(campos)) {
    if (!txt) continue;
    for (const nome of new Set(fidAtribuicoes(txt))) {
      const n = semAcento(nome).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp('\\b' + n + '\\b[^.]{0,40}\\b(did not|didn\'t|declined to|has not|would not|nao)\\s+(comment|respond|reply|confirm|comentou|respondeu|se pronunciou|quis comentar)').test(fx)) problemas.push({ tipo: 'atribuicao_sem_fonte', campo, trecho: nome, motivo: `O texto atribui uma declaração a ${nome}, mas a fonte diz que ${nome} não comentou.` });
    }
    const p = fidPolaridade(txt);
    if (p.exc && !fp.exc && fp.esc) problemas.push({ tipo: 'oferta_demanda_invertida', campo, motivo: 'Possível inversão entre oferta e demanda: o texto fala em excesso/oferta maior, a fonte fala em escassez.' });
    if (p.esc && !fp.esc && fp.exc) problemas.push({ tipo: 'oferta_demanda_invertida', campo, motivo: 'Possível inversão entre oferta e demanda: o texto fala em escassez, a fonte fala em excesso/oferta maior.' });
    for (const d of fidDirecoesPct(txt)) {
      const naFonte = fPct.filter((f) => Math.abs(f.n - d.n) < 1e-9);
      if (naFonte.length && !naFonte.some((f) => f.d === d.d)) problemas.push({ tipo: 'direcao_invertida', campo, trecho: d.n + '%', motivo: `O texto diz ${d.d} de ${d.n}%; na fonte esse percentual é de ${naFonte[0].d}.` });
    }
    const tx = semAcento(txt);
    for (const v of fidValores(txt)) {
      // "mais de US$ 2 bilhões" para 2,05 bilhões é fiel: com qualificador de aproximação, 10% de folga.
      const i = tx.indexOf(v.txt), qual = i > 0 && /(mais de|acima de|cerca de|quase|aproximadamente|em torno de|perto de|ao redor de)\s+(us\$|r\$|£|€)?\s*$/.test(tx.slice(Math.max(0, i - 30), i));
      const tol = qual ? 0.1 : 0.005;
      if (!v.vals.some((a) => fVal.some((b) => Math.abs(a - b) <= Math.max(1e-6, Math.abs(b) * tol)))) problemas.push({ tipo: 'numero_divergente', campo, trecho: v.txt, motivo: `Valor "${v.txt}" não aparece na fonte com essa ordem de grandeza.` });
    }
    for (const fr of fidFrases(txt)) {
      for (const m of (/\bnao\b/.test(fr) ? [] : fr.matchAll(FID_REAL_ANO))) {
        if (/previst|prazo|cronograma|antes d|ate |visando|meta/.test(m[2])) continue;
        const ano = m[3];
        if (!fx.includes(ano)) { problemas.push({ tipo: 'data_sem_fonte', campo, trecho: ano, motivo: `O texto diz que algo aconteceu em ${ano}, ano que não aparece na fonte.` }); continue; }
        const ctx = [...fx.matchAll(new RegExp('\\b' + ano + '\\b', 'g'))].map((y) => fx.slice(Math.max(0, y.index - 80), y.index));
        if (!ctx.some((c) => FID_REALIZADO.test(c)) && ctx.every((c) => FID_FUTURO.test(c))) problemas.push({ tipo: 'previsto_como_realizado', campo, trecho: ano, motivo: `A fonte trata ${ano} como previsão; o texto diz que já aconteceu.` });
      }
      if (/\bconfirm(ou|aram|a|ed|s)\b/.test(fr) && !/\b(nao|nunca|sem|not|n't)\b[^.]{0,25}confirm/.test(fr) && FID_NEG_CONF.test(fx) && !fFrases.some((s) => /\bconfirm(ou|aram|ed|s)\b/.test(s) && !FID_NEG_CONF.test(s))) {
        problemas.push({ tipo: 'negacao_invertida', campo, motivo: 'O texto afirma uma confirmação que a fonte diz não ter ocorrido.' });
      }
    }
  }
  return problemas;
}

const FID_TIPOS_IA = ['contradicao', 'sem_suporte', 'entidade', 'numero', 'data', 'causalidade', 'oferta_demanda', 'negacao', 'atribuicao', 'previsto_realizado', 'citacao'];
const FID_SISTEMA =
  'Você é o verificador de fatos do OWNews. Recebe a FONTE (autoridade factual, pode estar em inglês) e um TEXTO DO OWNEWS em português (título, buddy, corpo, impacto e resumo). ' +
  'Quebre o texto em afirmações (cada fato, número, nome, item de lista, declaração atribuída a alguém) e procure CADA uma na FONTE. ' +
  'veredito por afirmação: "ok" (a fonte diz isso, mesmo com outras palavras ou traduzido), "sem_suporte" (a fonte não diz — inclusive item de lista, exemplo ou detalhe que não aparece no texto da fonte), ' +
  '"contradicao" (a fonte diz o oposto), "entidade" (empresa, pessoa, navio, sonda, campo, país ou cargo trocado), "numero" (valor, percentual ou ordem de grandeza diferente), "data", ' +
  '"causalidade" (causa e efeito invertidos ou inventados), "oferta_demanda" (escassez × excesso, mais × menos), "negacao" (negação perdida ou criada), "atribuicao" (posto na boca de quem não disse), ' +
  '"previsto_realizado" (plano contado como fato consumado ou o contrário), "citacao" (aspas que não estão na fonte). ' +
  'Para cada "segundo X", "X afirmou", "X disse", "para X": confira na fonte se é X mesmo quem diz aquilo; se quem diz é outra pessoa ou empresa, é "atribuicao". ' +
  'Paráfrase fiel, tradução correta, resumo e omissão são "ok". Estilo não importa. "não X, mas Y" / "not X but Y": o que vale é Y. ' +
  'Confira todas, mas na resposta liste SOMENTE as que não são "ok". Responda SOMENTE JSON, curto: {"conferidas":número de afirmações conferidas,"afirmacoes":[{"campo":"titulo"|"buddy"|"corpo"|"impacto"|"resumo","trecho":string até 120 caracteres,"veredito":string,"fonte":string até 120 caracteres}]} — lista vazia quando tudo é fiel; "fonte" = o trecho da fonte que contradiz (vazio se não há).';
async function verificarFidelidadeIA(env, fonte, campos) {
  if (!env || !env.AI) return { erro: 'ia_indisponivel' };
  const texto = Object.entries(campos).filter(([, v]) => v).map(([k, v]) => k.toUpperCase() + ': ' + String(v)).join('\n\n');
  let saida;
  try {
    saida = await env.AI.run(BUDDY_IA_MODELO, { messages: [{ role: 'system', content: FID_SISTEMA }, { role: 'user', content: 'FONTE:\n' + String(fonte).slice(0, 5600) + '\n\nTEXTO DO OWNEWS:\n' + texto }], max_tokens: 4000, temperature: 0, reasoning_effort: 'medium' });
  } catch (e) { return { erro: 'verificador:' + String(e && e.message || e).slice(0, 100) }; }
  const j = extrairJsonIA(saida);
  const lista = j && (Array.isArray(j.afirmacoes) ? j.afirmacoes : Array.isArray(j.problemas) ? j.problemas : null);
  if (!lista) return { erro: 'verificador_json_invalido' };
  // Inferência no "impacto" (seção de leitura do OWNews) sem suporte literal = aviso; o resto muda o fato = grave.
  return { conferidas: Number(j.conferidas) || null, problemas: lista.map((p) => p && Object.assign({}, p, { tipo: String(p.veredito || p.tipo || '') })).filter((p) => p && FID_TIPOS_IA.includes(p.tipo))
    .map((p) => ({ tipo: p.tipo, campo: String(p.campo || ''), trecho: String(p.trecho || '').slice(0, 200), fonte: String(p.fonte || '').slice(0, 200), grave: !(p.tipo === 'sem_suporte' && p.campo === 'impacto') })) };
}
const FID_MOTIVO_LEGIVEL = { contradicao: 'Contradiz a fonte', sem_suporte: 'Afirmação sem suporte na fonte', entidade: 'Entidade trocada', numero: 'Número divergente da fonte', data: 'Data divergente da fonte', causalidade: 'Causa e efeito não sustentados pela fonte', oferta_demanda: 'Possível inversão entre oferta e demanda', negacao: 'Negação invertida', atribuicao: 'Atribuição não sustentada pela fonte', previsto_realizado: 'Previsão contada como fato realizado (ou o contrário)', citacao: 'Citação que não está na fonte' };
/* Barreira final: PASS | WARN | BLOCK. "resumo" (lead da fonte traduzido) com problema não bloqueia
   a matéria: sai do ar (resumo nulo). Falha do verificador = BLOCK técnico (fail closed). */
async function barreiraFidelidade(env, fonte, campos, opcoes) {
  const det = verificarRelacoesFonte(fonte, campos);
  const detMateria = det.filter((p) => p.campo !== 'resumo');
  if (detMateria.length) return { veredito: 'BLOCK', origem: 'regras', problemas: det, motivo: detMateria[0].motivo, removerResumo: det.some((p) => p.campo === 'resumo') };
  if (opcoes && opcoes.semIA) return { veredito: 'PASS', origem: 'regras', problemas: det, removerResumo: det.length > 0 };
  const ia = await verificarFidelidadeIA(env, fonte, campos);
  if (ia.erro) return { veredito: 'BLOCK', origem: 'erro', erro: ia.erro, problemas: [], motivo: 'Verificador de fidelidade indisponível — não publicado (fail closed).' };
  const graves = ia.problemas.filter((p) => p.grave && p.campo !== 'resumo');
  const removerResumo = det.length > 0 || ia.problemas.some((p) => p.campo === 'resumo');
  if (graves.length) return { veredito: 'BLOCK', origem: 'ia', problemas: ia.problemas, motivo: (FID_MOTIVO_LEGIVEL[graves[0].tipo] || graves[0].tipo) + (graves[0].trecho ? ': "' + graves[0].trecho + '"' : '') + '.', removerResumo };
  return { veredito: ia.problemas.some((p) => p.campo !== 'resumo') ? 'WARN' : 'PASS', origem: 'ia', problemas: ia.problemas, removerResumo };
}
/* Instrução da 2ª redação a partir do bloqueio: o que estava errado e o que a fonte diz. */
function dicaFidelidade(b) {
  return (b.problemas || []).filter((p) => p.campo !== 'resumo').slice(0, 4).map((p) => '- ' + (p.motivo || (FID_MOTIVO_LEGIVEL[p.tipo] || p.tipo) + (p.trecho ? ' em "' + p.trecho + '"' : '') + (p.fonte ? ' — a fonte diz: "' + p.fonte + '"' : '')) + ' Preserve exatamente a relação factual da fonte.').join('\n');
}

/* ==== IMAGEM VÁLIDA OU FALLBACK (03/11/2026) ====
   Toda notícia publicada tem imagem: a foto da fonte, se for uma FOTO de verdade; senão o portal
   mostra a capa editorial OWNews (institucional, nunca finge ser o fato). Antes de gravar, baixa
   só o começo do arquivo e confere: responde, é imagem (não HTML/SVG), dimensões lidas do próprio
   cabeçalho (JPEG/PNG/WebP/GIF) com no mínimo 400×200 e proporção entre 0,5 e 3,2 — fora disso é
   ícone, logo, pixel de rastreamento ou banner. Falhou → fallback (nunca card quebrado). */
function dimensoesImagem(b) {
  if (!b || b.length < 26) return null;
  const u16 = (i) => (b[i] << 8) | b[i + 1], le16 = (i) => b[i] | (b[i + 1] << 8), le24 = (i) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { w: (b[16] << 24 | b[17] << 16 | b[18] << 8 | b[19]) >>> 0, h: (b[20] << 24 | b[21] << 16 | b[22] << 8 | b[23]) >>> 0, tipo: 'png' };
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return { w: le16(6), h: le16(8), tipo: 'gif' };
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) {
    const f = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (f === 'VP8X') return { w: le24(24) + 1, h: le24(27) + 1, tipo: 'webp' };
    if (f === 'VP8 ' && b.length >= 30) return { w: le16(26) & 0x3fff, h: le16(28) & 0x3fff, tipo: 'webp' };
    if (f === 'VP8L' && b.length >= 25) { const v = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24); return { w: (v & 0x3fff) + 1, h: ((v >> 14) & 0x3fff) + 1, tipo: 'webp' }; }
    return null;
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: u16(i + 7), h: u16(i + 5), tipo: 'jpeg' };
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      i += 2 + u16(i + 2);
    }
    return null;
  }
  return null;
}
function avaliarImagem(contentType, bytes) {
  const ct = String(contentType || '').toLowerCase();
  // Servidor sem content-type (ou genérico) não condena a foto: decide pelos bytes. SVG/HTML nunca.
  const generico = !ct || ct.startsWith('application/octet-stream') || ct.startsWith('binary/');
  if (ct.includes('svg') || (!ct.startsWith('image/') && !generico)) return { ok: false, motivo: 'nao_e_foto:' + (ct.split(';')[0] || 'sem_tipo') };
  const d = dimensoesImagem(bytes);
  if (!d) {
    // JPEG com metadados enormes ou AVIF/HEIC: dimensão não lida no começo do arquivo; arquivo grande = foto.
    const jpeg = bytes && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const ftyp = bytes && bytes.length > 12 && String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]) === 'ftyp';
    if ((jpeg || ftyp) && bytes.length >= 20000) return { ok: true, w: null, h: null, tipo: jpeg ? 'jpeg' : 'avif' };
    return { ok: false, motivo: 'dimensoes_ilegiveis' };
  }
  if (d.w < 400 || d.h < 200) return { ok: false, motivo: 'pequena:' + d.w + 'x' + d.h };
  const r = d.w / d.h;
  if (r < 0.5 || r > 3.2) return { ok: false, motivo: 'proporcao:' + d.w + 'x' + d.h };
  return { ok: true, w: d.w, h: d.h, tipo: d.tipo };
}
async function validarImagemRemota(url) {
  try {
    const r = await fetch(url, { headers: { Range: 'bytes=0-65535', 'User-Agent': 'Mozilla/5.0 (compatible; OWNewsBot/1.0)' }, redirect: 'follow', signal: AbortSignal.timeout(8000) });
    if (!r.ok) return { ok: false, motivo: 'http_' + r.status };
    const buf = new Uint8Array(await r.arrayBuffer());
    return avaliarImagem(r.headers.get('content-type'), buf.subarray(0, 65536));
  } catch (e) { return { ok: false, motivo: 'erro:' + String(e && e.message || e).slice(0, 40) }; }
}

/* ==== ORÇAMENTO DE SUBREQUESTS POR INVOCAÇÃO (P0 31/10/2026) ====
   Plano Free: 50 subrequests por invocação (fetch, DO, Workers AI). Medido
   com o worker real (harness tests/medir_subrequests.mjs): Grupo C gastava
   71 — pautas já reprovadas ainda baixavam página e consultavam banner — e
   o alarme somava a varredura extra do Grupo A na mesma invocação. Quem
   estourava eram justamente as pautas NOVAS (IA → "Too many subrequests").
   Agora cada pauta nova reserva o custo máximo ANTES de começar; sem saldo
   ela fica "adiada_orcamento" (nada é gravado) e volta na próxima execução.
   ORC_LIMITE deixa folga para o registro da execução e o Telegram. */
// Teste de estresse (tests/estresse_orcamento_test.mjs): 36 deixa >= 10 de margem até 50 no pior caso
// (redirects, Telegram/registro depois da coleta, pequenas mudanças futuras).
const ORC_LIMITE = 36;
const CUSTO_FONTE = 3;      // feed + títulos recentes + URLs existentes (+1 quando lê a memória)
const CUSTO_PAUTA_PT = 10;  // página + banner + validação da imagem + IA (até 2) + verificador de fidelidade (até 2) + arquivo + memória + gravação
const CUSTO_PAUTA_EN = 12;  // + tradução de título e resumo
const CUSTO_CONTEXTO_V2 = 3; // pacote de contexto: Radar + histórico OWNews + documento primário
function comOrcamento(env) {
  if (!env || env.__orc) return env;
  const e = Object.create(env);
  e.__orc = { usados: 0, adiadas: 0 };
  return e;
}
function gastarOrcamento(env, n) { if (env && env.__orc) env.__orc.usados += n; }
function reservarOrcamento(env, n) {
  if (!env || !env.__orc) return true;
  if (env.__orc.usados + n > ORC_LIMITE) { env.__orc.adiadas++; return false; }
  env.__orc.usados += n;
  return true;
}
/* Devolve a parte da reserva que a pauta não usou (gasto real contado nos pontos de chamada). */
function devolverOrcamento(env, reservado, gasto) { if (env && env.__orc && reservado > gasto) env.__orc.usados -= reservado - gasto; }
/* Fonte inteira só começa se o saldo cobre o custo fixo dela + 1 pauta; senão é adiada
   (o feed nem é baixado) e entra na próxima execução do grupo. Antes, com o orçamento
   esgotado, cada fonte seguinte ainda gastava ~4 subrequests fixos (estresse: 48/50). */
async function comSaldoFonte(env, nome, coletar) {
  if (env && env.__orc && saldoOrcamento(env) < CUSTO_FONTE + CUSTO_PAUTA_PT) {
    (env.__orc.fontesAdiadas = env.__orc.fontesAdiadas || []).push(nome);
    return { ok: true, fonte: nome, adiada_orcamento: true, noticias: [], inseridas: 0 };
  }
  return coletar();
}
function saldoOrcamento(env) { return env && env.__orc ? ORC_LIMITE - env.__orc.usados : ORC_LIMITE; }

/* ==== FALHA TÉCNICA ≠ REPROVAÇÃO (deferred técnico) ====
   Erro de IA, leitura ou gravação não é decisão editorial: não entra na
   memória de reprovação. Fica em 'tec:<hash>' (BuddyIAPoller) com backoff
   (20, 40, 80 min); na 4ª falha em 24 h a pauta para de ser tentada até o
   dia seguinte — uma pauta defeituosa não consome o lote toda hora. */
const TEC_MAX_TENTATIVAS = 4;
const TEC_BACKOFF_BASE_MIN = 20;
function decisaoFalhaTecnica(tec, agoraMs) {
  if (!tec || !Number.isFinite(tec.t)) return 'tentar';
  if (agoraMs - tec.t > 24 * 3600000) return 'tentar';
  if ((tec.n || 1) >= TEC_MAX_TENTATIVAS) return 'esgotado';
  const espera = TEC_BACKOFF_BASE_MIN * 60000 * Math.pow(2, (tec.n || 1) - 1);
  return agoraMs - tec.t < espera ? 'aguardar' : 'tentar';
}
async function registrarFalhaTecnica(env, hash, erro, extra) {
  if (!env.BUDDY_IA_DO || !hash) return;
  try { await env.BUDDY_IA_DO.get(env.BUDDY_IA_DO.idFromName('global')).fetch('https://buddy-ia.interno/tecnica', { method: 'POST', body: JSON.stringify(Object.assign({ hash, erro: String(erro || '').slice(0, 120) }, extra || {})) }); } catch { /* best effort */ }
}
/* Watchdog: pautas em falha técnica — pendentes (vão ser tentadas), desistidas no dia e idade da mais antiga. */
async function resumirFalhasTecnicas(env, agora) {
  if (!env.BUDDY_IA_DO) return null;
  try {
    const r = await env.BUDDY_IA_DO.get(env.BUDDY_IA_DO.idFromName('global')).fetch('https://buddy-ia.interno/tecnicas');
    const j = r.ok ? await r.json() : {};
    const lista = Object.values(j || {});
    const pend = lista.filter((t) => decisaoFalhaTecnica(t, agora) !== 'esgotado');
    const maisAntiga = lista.reduce((m, t) => Math.min(m, t.t || agora), agora);
    return {
      pendentes: pend.length,
      esgotadas_24h: lista.length - pend.length,
      mais_antiga_h: lista.length ? Math.round((agora - maisAntiga) / 360000) / 10 : null,
      exemplos: lista.slice(0, 5).map((t) => ({ titulo: t.ti || null, fonte: t.f || null, tentativas: t.n, erro: t.e }))
    };
  } catch { return null; }
}
/* Memória das pautas numa chamada só: reprovações (3 dias) + falhas técnicas (24 h). */
async function listarMemoriaPautas(env) {
  const vazio = { rej: new Map(), tec: new Map() };
  if (!env.BUDDY_IA_DO) return vazio;
  try {
    const r = await env.BUDDY_IA_DO.get(env.BUDDY_IA_DO.idFromName('global')).fetch('https://buddy-ia.interno/rejeicoes?v=3');
    const j = r.ok ? await r.json() : null;
    if (!j || typeof j !== 'object' || Array.isArray(j) || !j.rej) return vazio;
    return { rej: new Map(Object.entries(j.rej || {})), tec: new Map(Object.entries(j.tec || {})) };
  } catch { return vazio; }
}

/* ==== WATCHDOG DO MIX EDITORIAL (03/11/2026) ====
   Não força publicação; só sinaliza quando o portal deixa de ser brasileiro: quase todas as
   últimas publicações são internacionais sem ligação com o Brasil (ficam fora do índice no
   portal), ou passaram muitas horas sem nenhuma matéria brasileira/indexável. Também mede
   imagem: publicação sem imagem própria vai para o fallback institucional. */
const LIGACAO_BRASIL_PT = /\bbrasil|brasileir|petrobras|\banp\b|pr[ée]-sal|bacia (de |do |potiguar)(campos|santos|esp[ií]rito santo|sergipe|foz)|margem equatorial|foz do amazonas|maca[ée]|rio de janeiro|niter[óo]i|b[úu]zios|\bmero\b|\bprio\b|\bppsa\b|amap[áa]/i;
const FONTES_INTERNACIONAIS_NOMES = new Set(['Offshore Energy', 'Marine Technology News', 'Transocean', 'SBM Offshore', 'OE Digital', 'World Oil']);
function diagnosticarMix(proprias, agora) {
  const ord = (proprias || []).filter((a) => a.buddy_source === 'ownews').slice().sort((a, b) => new Date(b.created_at || b.published_at) - new Date(a.created_at || a.published_at));
  const brasileira = (a) => !FONTES_INTERNACIONAIS_NOMES.has(a.image_credit) || LIGACAO_BRASIL_PT.test(String(a.title || ''));
  const ultimas = ord.slice(0, 10);
  const intlSemBrasil = ultimas.filter((a) => !brasileira(a)).length;
  const ultimaBr = ord.find(brasileira);
  const horasSemBr = ultimaBr ? Math.round((agora - new Date(ultimaBr.created_at || ultimaBr.published_at).getTime()) / 360000) / 10 : null;
  const h24 = ord.filter((a) => agora - new Date(a.created_at || a.published_at).getTime() <= 86400000);
  const semImagem24 = h24.filter((a) => !a.image_url).length;
  const motivos = [];
  if (ultimas.length >= 5 && intlSemBrasil / ultimas.length >= 0.7) motivos.push(intlSemBrasil + ' das últimas ' + ultimas.length + ' publicações são internacionais sem ligação com o Brasil');
  // Só é mix degradado se OUTRA coisa foi publicada no lugar (a mais recente é internacional); sem publicar nada é
  // silêncio, tratado pelo watchdog.
  if ((horasSemBr === null || horasSemBr >= 24) && ord.length && !brasileira(ord[0])) motivos.push(horasSemBr === null ? 'nenhuma matéria brasileira na janela' : Math.round(horasSemBr) + 'h sem matéria brasileira/indexável');
  if (h24.length >= 4 && semImagem24 / h24.length > 0.5) motivos.push(semImagem24 + ' de ' + h24.length + ' publicações em 24h sem imagem própria (fallback institucional)');
  return {
    estado: motivos.length ? 'mix_editorial_degradado' : 'ok',
    motivos, ultimas_internacionais_sem_brasil: intlSemBrasil, ultimas_avaliadas: ultimas.length,
    horas_sem_materia_brasileira: horasSemBr, publicadas_24h: h24.length, sem_imagem_propria_24h: semImagem24
  };
}

/* ==== WATCHDOG: SILÊNCIO EDITORIAL x PIPELINE TRAVADO ====
   0 publicação sozinho não é falha (fim de semana, fontes sem pauta nova).
   Travado = sem publicar E com pauta nova sendo impedida por motivo
   TÉCNICO (IA/gravação/leitura com erro, orçamento estourado, fonte com
   erro). Recebe o funil agregado da janela (mesmo formato de agregar()). */
function diagnosticarPipeline({ horasSemPublicar, janela, fontesComErro }) {
  const j = janela || {};
  const tecnicas = (j.tecnicas || 0) + (j.insercao_falhou || 0) + ((j.motivos || {}).ia_indisponivel || 0);
  // Fonte adiada pelo teto de subrequests é rodízio (lida na execução seguinte): só pesa como trava quando o
  // teto é atingido em metade ou mais das execuções. 16/11/2026: 4 fontes adiadas em 3 de 51 execuções viraram
  // "pipeline travado" num domingo sem pauta publicável.
  const orcCronico = (j.execucoes_orcamento_atingido || 0) > 0 && (j.execucoes_orcamento_atingido || 0) * 2 >= (j.execucoes || 0);
  const adiadasOrc = (j.adiadas_orcamento || 0) + (orcCronico ? (j.fontes_adiadas_orcamento || 0) : 0);
  const novas = (j.ia_avaliadas || 0) + tecnicas + adiadasOrc;
  const motivos = [];
  if (tecnicas) motivos.push(tecnicas + ' pauta(s) parada(s) por erro técnico');
  if (adiadasOrc) motivos.push(adiadasOrc + ' pauta(s) adiada(s) por orçamento de subrequests');
  if ((fontesComErro || []).length) motivos.push('fonte com erro: ' + fontesComErro.join(', '));
  const sem = Number.isFinite(horasSemPublicar) ? horasSemPublicar : Infinity;
  // Matéria APROVADA perdida na gravação do banco (04/11: summary nulo, 23502) é sempre alarme, mesmo
  // com outras publicando — o watchdog antigo só via "erro técnico" genérico depois de 6 h de silêncio.
  if (j.insercao_falhou) return { estado: 'gravacao_falhando', novas, tecnicas, adiadas_orcamento: adiadasOrc, motivos: [j.insercao_falhou + ' matéria(s) aprovada(s) recusada(s) pelo banco na gravação — ver /admin/tecnicas'].concat(motivos) };
  if (sem < 6) return { estado: 'publicando', novas, tecnicas, adiadas_orcamento: adiadasOrc, motivos };
  // Pauta nova existe e a maior parte dela trava por motivo técnico.
  if ((tecnicas + adiadasOrc) >= 3 && (tecnicas + adiadasOrc) * 2 >= novas) {
    return { estado: 'editorial_pipeline_stalled', novas, tecnicas, adiadas_orcamento: adiadasOrc, motivos };
  }
  if ((j.ia_avaliadas || 0) >= 8 && !(j.ia_aprovadas || 0)) {
    return { estado: 'gate_reprovando_tudo', novas, tecnicas, adiadas_orcamento: adiadasOrc, motivos: motivos.concat([(j.ia_avaliadas || 0) + ' pautas novas avaliadas pela IA, nenhuma aprovada']) };
  }
  return { estado: 'silencio_editorial', novas, tecnicas, adiadas_orcamento: adiadasOrc,
    motivos: motivos.concat([novas ? novas + ' pauta(s) nova(s) avaliada(s), nenhuma com qualidade para publicar' : 'nenhuma pauta nova relevante nas fontes']) };
}

/* Memória de reprovação do gate (storage do BuddyIAPoller, 3 dias). */
// Mapa hash -> { c: classe, n: tentativas reprovadas, t: ms, m: motivos }.
async function listarRejeicoesRecentes(env) {
  if (!env.BUDDY_IA_DO) return new Map();
  try {
    const r = await env.BUDDY_IA_DO.get(env.BUDDY_IA_DO.idFromName('global')).fetch('https://buddy-ia.interno/rejeicoes?v=2');
    const j = r.ok ? await r.json() : [];
    // Formato antigo (lista de hashes) = bloqueio simples.
    return new Map(Array.isArray(j) ? j.map((h) => [h, { c: 'definitiva', n: 1, t: 0, m: [] }]) : Object.entries(j || {}));
  } catch { return new Map(); }
}
async function registrarRejeicao(env, hash, classe, extra) {
  if (!env.BUDDY_IA_DO || !hash) return;
  try { await env.BUDDY_IA_DO.get(env.BUDDY_IA_DO.idFromName('global')).fetch('https://buddy-ia.interno/rejeitar', { method: 'POST', body: JSON.stringify(Object.assign({ hash, classe: classe || 'corrigivel' }, extra || {})) }); } catch { /* best effort */ }
}
/* Recuperação de reprovação CORRIGÍVEL (Topo Fresco, 2026-10-20): uma pauta
   NOVA (<= REJ_RECUPERACAO_PAUTA_MAX_H) reprovada por forma ganha UMA nova
   redação dirigida (com os motivos e dicas da reprovação) depois de
   REJ_RECUPERACAO_APOS_H. Reprovou de novo -> n = 2 -> memória de 3 dias.
   Definitiva (fora do escopo, sem material) nunca é recuperada. */
const REJ_RECUPERACAO_APOS_H = 2;
const REJ_RECUPERACAO_PAUTA_MAX_H = 36;
function decisaoMemoriaRejeicao(rej, idadePautaH, agoraMs) {
  if (!rej) return 'avaliar';
  if (rej.c === 'definitiva' || (rej.n || 1) >= 2) return 'bloquear';
  if (!Number.isFinite(idadePautaH) || idadePautaH > REJ_RECUPERACAO_PAUTA_MAX_H) return 'bloquear';
  if ((agoraMs - (rej.t || 0)) < REJ_RECUPERACAO_APOS_H * 3600000) return 'bloquear';
  return 'recuperar';
}

/* Converte uma matéria do acervo em matéria OWNews (ou a marca como
   insuficiente/fora de escopo). Usado pelo retroprocessamento (IA) e pela
   rota admin /admin/materia-ownews (textos escritos fora do Worker —
   passam pelo MESMO gate antes de gravar). Nunca grava texto reprovado.
   Ordem: arquiva a fonte ANTES de sobrescrever articles.content. */
async function aplicarMateriaOWNews(env, a, mat, fonteMaterial) {
  const fonte = String(fonteMaterial || '').trim();
  let patch;
  if (mat.acao === 'insuficiente') patch = { buddy_source: 'insuficiente' };
  else if (mat.acao === 'duplicada') patch = { buddy_source: 'duplicada' };
  else if (mat.acao === 'fora_escopo') patch = { buddy_source: 'ia_fora_escopo' };
  else {
    const v = validarMateriaOWNews(mat, a, fonte);
    if (!v.ok) return { ok: false, motivos: v.motivos };
    if (!(await arquivarMaterialFonte(env, a.hash, { id: a.id, url: a.original_url || null, material: fonte, conteudo_banco: a.content || null, lead: a.summary || null, em: new Date().toISOString() }))) {
      return { ok: false, motivos: ['arquivo_fonte_falhou'] };
    }
    patch = { content: v.corpo, buddy_summary: v.buddy_summary, why_it_matters: v.why_it_matters, buddy_source: MATERIA_OWNEWS, buddy_reviewed_at: new Date().toISOString() };
    // Título revisado (ex.: release publicado com título em inglês).
    if (mat.titulo) {
      const tt = sanearTextoPublicacao(String(mat.titulo));
      const errT = detectarErrosTexto(tt + '.').filter((e) => e !== 'frase_incompleta');
      if (tt.length < 15 || tt.length > 170 || errT.length || tituloEmIngles(tt)) return { ok: false, motivos: ['titulo_invalido'].concat(errT) };
      patch.title = tt;
    }
  }
  const pr = await fetch(`${env.SUPABASE_URL}/rest/v1/articles?id=eq.${encodeURIComponent(a.id)}`, {
    method: 'PATCH', headers: { ...supabaseHeaders(env), 'Content-Type': 'application/json', 'Prefer': 'return=minimal' }, body: JSON.stringify(patch)
  });
  return pr.ok ? { ok: true, estado: patch.buddy_source } : { ok: false, motivos: ['patch_http_' + pr.status] };
}

/* Retroprocessamento do acervo com IA (BuddyIAPoller e rota admin): matérias
   publicadas que ainda não são matéria OWNews. Material curto demais vira
   'insuficiente' (fora do índice, sem inventar). */
async function retroprocessarCamadaIA(env, limite) {
  const max = Math.max(1, Math.min(limite || 3, 8));
  const out = { consultados: 0, aprovados: 0, rejeitados: 0, fora_escopo: 0, insuficiente: 0, erros: 0, interrompido: null, detalhes: [] };
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) { out.interrompido = 'supabase_nao_configurado'; return out; }
  const filtro = 'or=(buddy_source.is.null,buddy_source.not.in.(ownews,insuficiente,ia_fora_escopo,ownews_rejeitado,duplicada))';
  const resp = await fetch(`${env.SUPABASE_URL}/rest/v1/articles?select=id,title,summary,content,hash,original_url&status=eq.published&${filtro}&order=published_at.desc&limit=20`, { headers: supabaseHeaders(env) });
  if (!resp.ok) { out.interrompido = 'select_http_' + resp.status; return out; }
  const artigos = await resp.json();
  out.consultados = artigos.length;
  let processados = 0, subreq = 1; // limite Free: 50 subrequests/invocação
  for (const a of artigos) {
    if (processados >= max || subreq >= 40) break;
    const corpo = String(a.content || '').trim(), resumo = String(a.summary || '').trim();
    let r;
    if (corpo.length < 300 || corpo === resumo) {
      r = await aplicarMateriaOWNews(env, a, { acao: 'insuficiente' }, corpo); subreq += 1;
      if (r.ok) out.insuficiente++;
    } else {
      processados++;
      const g = await gerarCamadaEditorialIA(env, a, corpo, 1, { manterTitulo: true });
      subreq += g.tentativas || 1;
      if (g.erro) { out.erros++; out.interrompido = g.erro; break; }
      if (g.ok) { r = await aplicarMateriaOWNews(env, a, { acao: 'publicar', buddy_summary: g.buddy_summary, why_it_matters: g.why_it_matters, corpo: g.corpo }, corpo); subreq += 2; if (r.ok) out.aprovados++; }
      else if (g.relacao === 'nenhuma') { r = await aplicarMateriaOWNews(env, a, { acao: 'fora_escopo' }, corpo); subreq += 1; if (r.ok) out.fora_escopo++; }
      else {
        // Reprovado: marca para não gastar IA de novo; continua fora do índice.
        const pr = await fetch(`${env.SUPABASE_URL}/rest/v1/articles?id=eq.${encodeURIComponent(a.id)}`, {
          method: 'PATCH', headers: { ...supabaseHeaders(env), 'Content-Type': 'application/json', 'Prefer': 'return=minimal' }, body: JSON.stringify({ buddy_source: 'ownews_rejeitado' })
        });
        subreq += 1; r = { ok: pr.ok }; out.rejeitados++;
      }
      out.detalhes.push({ id: a.id, ok: !!g.ok, relacao: g.relacao || null, motivos: g.motivos || [] });
    }
    if (r && !r.ok) { out.erros++; out.interrompido = (r.motivos || []).join(',') || 'patch'; break; }
  }
  return out;
}

/* Rota admin: grava matérias OWNews escritas fora do Worker (backfill do
   acervo), SEMPRE passando pelo gate validarMateriaOWNews contra o material
   da fonte. Corpo: { itens: [{ id, acao, buddy_summary, corpo, why_it_matters,
   fonte_material? }] } — fonte_material = texto da fonte quando o banco só
   tem o resumo (ex.: fontes em inglês). Até 12 itens por chamada. */
/* Correção de idioma do acervo (incidente de 30/10/2026). POST { itens: [{ id, titulo?, resumo?, rascunho? }] }.
   - titulo/resumo: só entram se o texto novo for PT-BR (idiomaTexto === 'pt'); título com 15–170
     caracteres e sem erro de texto. Nada é gerado aqui: o texto vem revisado na requisição.
   - rascunho: tira do ar (status 'rejected', o mesmo da recusa na revisão; reversível voltando a
     'published') SÓ se título ou corpo atual estiverem em inglês. ('draft' não passa na
     restrição articles_status_check do banco.)
   Devolve os valores anteriores de cada campo alterado (cópia de segurança de quem chamou).
   1 leitura em lote + 1 PATCH por item (≤ 30 itens: cabe no limite de subrequests). */
async function rotaAdminCorrigirIdioma(request, env) {
  if (request.method !== 'POST') return Response.json({ ok: false, erro: 'use POST' }, { status: 405 });
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return Response.json({ ok: false, erro: 'Supabase não configurado' });
  let corpo;
  try { corpo = await request.json(); } catch { return Response.json({ ok: false, erro: 'json inválido' }, { status: 400 }); }
  const itens = (Array.isArray(corpo && corpo.itens) ? corpo.itens : []).filter((it) => it && /^[0-9a-f-]{36}$/i.test(String(it.id || ''))).slice(0, 30);
  if (!itens.length) return Response.json({ ok: false, erro: 'sem itens válidos' }, { status: 400 });
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/articles?select=id,title,summary,content,status&id=in.(${itens.map((it) => it.id).join(',')})`, { headers: supabaseHeaders(env) });
  if (!r.ok) return Response.json({ ok: false, erro: 'select_http_' + r.status });
  const atuais = new Map((await r.json()).map((a) => [a.id, a]));
  const resultados = [];
  for (const it of itens) {
    const a = atuais.get(it.id);
    if (!a) { resultados.push({ id: it.id, ok: false, motivos: ['nao_encontrado'] }); continue; }
    const patch = {}, antes = {}, motivos = [];
    if (it.titulo != null) {
      const tt = sanearTextoPublicacao(String(it.titulo));
      const errT = detectarErrosTexto(tt + '.').filter((e) => e !== 'frase_incompleta');
      if (tt.length < 15 || tt.length > 170 || errT.length || idiomaTexto(tt) !== 'pt') motivos.push('titulo_invalido');
      else { patch.title = tt; antes.title = a.title; }
    }
    if (it.resumo != null) {
      const rr = sanearTextoPublicacao(String(it.resumo));
      if (rr.length < 20 || idiomaTexto(rr) !== 'pt') motivos.push('resumo_invalido');
      else { patch.summary = rr; antes.summary = a.summary; }
    }
    if (it.rascunho === true) {
      if (!textoEmIngles(a.title) && !textoEmIngles(String(a.content || '').slice(0, 1500))) motivos.push('rascunho_so_para_ingles');
      else { patch.status = 'rejected'; antes.status = a.status; }
    }
    if (motivos.length || !Object.keys(patch).length) { resultados.push({ id: it.id, ok: false, motivos: motivos.length ? motivos : ['nada_a_alterar'] }); continue; }
    const pr = await fetch(`${env.SUPABASE_URL}/rest/v1/articles?id=eq.${encodeURIComponent(it.id)}`, {
      method: 'PATCH', headers: { ...supabaseHeaders(env), 'Content-Type': 'application/json', 'Prefer': 'return=minimal' }, body: JSON.stringify(patch)
    });
    if (pr.ok) { resultados.push({ id: it.id, ok: true, alterado: Object.keys(patch), antes }); continue; }
    let erro = null;
    try { erro = (await pr.json()).message || null; } catch { /* sem corpo */ }
    resultados.push({ id: it.id, ok: false, motivos: ['patch_http_' + pr.status], erro, antes });
  }
  return Response.json({ ok: resultados.every((x) => x.ok), resultados });
}

async function rotaAdminMateriaOWNews(request, env) {
  if (request.method !== 'POST') return Response.json({ ok: false, erro: 'use POST' }, { status: 405 });
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return Response.json({ ok: false, erro: 'Supabase não configurado' });
  let corpo;
  try { corpo = await request.json(); } catch { return Response.json({ ok: false, erro: 'json inválido' }, { status: 400 }); }
  const itens = Array.isArray(corpo && corpo.itens) ? corpo.itens.slice(0, 12) : [];
  const resultados = [];
  for (const it of itens) {
    if (!it || !/^[0-9a-f-]{36}$/i.test(String(it.id || ''))) { resultados.push({ id: it && it.id, ok: false, motivos: ['id_invalido'] }); continue; }
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/articles?select=id,title,summary,content,hash,original_url,buddy_source&id=eq.${encodeURIComponent(it.id)}`, { headers: supabaseHeaders(env) });
    const a = r.ok ? (await r.json())[0] : null;
    if (!a) { resultados.push({ id: it.id, ok: false, motivos: ['nao_encontrado'] }); continue; }
    // Matéria já convertida: a fonte está no arquivo, não em content.
    let fonte = it.fonte_material || null;
    if (!fonte && a.buddy_source === MATERIA_OWNEWS) { const arq = await lerMaterialFonte(env, a.hash); fonte = arq && arq.material; }
    if (!fonte) fonte = a.content;
    if (!fonte && it.acao === 'publicar') { resultados.push({ id: it.id, ok: false, motivos: ['fonte_indisponivel'] }); continue; }
    const res = await aplicarMateriaOWNews(env, a, it, fonte);
    resultados.push(Object.assign({ id: it.id }, res));
  }
  return Response.json({ ok: resultados.every((x) => x.ok), resultados });
}

/* BuddyIAPoller — Durable Object com Alarm próprio (invocação separada da
   coleta: não disputa o limite de subrequests do EditorialPoller e não usa
   cron trigger — conta está em 5/5). Teto diário guardado no storage do
   próprio DO (quota separada do Workers KV: zero PUT em KV). Também guarda
   o arquivo do material da fonte (chaves 'fonte:<hash>'). */
const BUDDY_IA_POR_ALARME = 3;
// Troca de modelo do redator (P0 Pipeline 2026-10-19): rejeições anteriores
// a este instante foram dadas pelo modelo antigo e são descartadas.
const BUDDY_IA_REJ_VALIDA_DESDE = Date.parse('2026-10-19T14:33:00Z');
// Reprovação CORRIGÍVEL só vale para a versão do redator/gate que a deu:
// a cada melhoria de redação este instante avança e a pauta (ainda no feed
// e com até PAUTA_IDADE_MAX_H) ganha UMA nova avaliação. Definitiva (escopo,
// substância) continua valendo 3 dias. Entrada antiga sem classe = corrigível.
const BUDDY_IA_REJ_CORRIGIVEL_DESDE = Date.parse('2026-10-22T20:12:00Z');
const BUDDY_IA_TETO_DIA = 24;
const BUDDY_IA_INTERVALO_MS = 60 * 60 * 1000;
export class BuddyIAPoller {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.pronto = this.inicializar();
  }
  async inicializar() {
    const alarme = await this.state.storage.getAlarm();
    if (!alarme) await this.state.storage.setAlarm(Date.now() + 60000);
  }
  async rodar(limite, ignorarTeto) {
    const dia = new Date().toISOString().slice(0, 10);
    const chave = 'feitos:' + dia;
    const feitos = (await this.state.storage.get(chave)) || 0;
    const restante = ignorarTeto ? limite : Math.min(limite, BUDDY_IA_TETO_DIA - feitos);
    if (restante <= 0) return { pulado: 'teto_diario', feitos };
    const r = await retroprocessarCamadaIA(this.env, restante);
    const gastos = r.aprovados + r.rejeitados + r.fora_escopo;
    if (gastos) await this.state.storage.put(chave, feitos + gastos);
    await this.state.storage.put('ultimo', { em: new Date().toISOString(), aprovados: r.aprovados, rejeitados: r.rejeitados, fora_escopo: r.fora_escopo, insuficiente: r.insuficiente, erros: r.erros, interrompido: r.interrompido });
    return Object.assign({ feitos_hoje: feitos + gastos }, r);
  }
  async fetch(request) {
    await this.pronto;
    const url = new URL(request.url);
    if (url.pathname === '/arquivar' && request.method === 'POST') {
      const d = await request.json();
      if (!d || !d.hash || !d.material) return Response.json({ ok: false }, { status: 400 });
      const k = 'fonte:' + d.hash;
      if (!(await this.state.storage.get(k))) await this.state.storage.put(k, d);
      return Response.json({ ok: true });
    }
    if (url.pathname === '/rejeitar' && request.method === 'POST') {
      const d = await request.json();
      if (d && d.hash) {
        const c = d.classe === 'definitiva' ? 'definitiva' : 'corrigivel';
        const ant = await this.state.storage.get('rej:' + d.hash);
        const antValida = ant && typeof ant === 'object' && ant.t >= (ant.c === 'definitiva' ? BUDDY_IA_REJ_VALIDA_DESDE : BUDDY_IA_REJ_CORRIGIVEL_DESDE);
        await this.state.storage.put('rej:' + d.hash, {
          t: Date.now(), c, n: antValida ? (ant.n || 1) + 1 : 1,
          m: Array.isArray(d.motivos) ? d.motivos.slice(0, 6).map((x) => String(x).slice(0, 60)) : [],
          ti: d.titulo ? String(d.titulo).slice(0, 140) : undefined, f: d.fonte ? String(d.fonte).slice(0, 40) : undefined
        });
        // Bloqueio da barreira de fidelidade: rascunho + motivo legível ficam para diagnóstico (30 dias).
        const b = d.bloqueio;
        if (b && typeof b === 'object') {
          const cx = (v, n) => v ? String(v).slice(0, n) : undefined, r = b.rascunho || {};
          await this.state.storage.put('bloq:' + d.hash, { t: Date.now(), ti: cx(d.titulo, 140), f: cx(d.fonte, 40), motivo: cx(b.motivo, 300), origem: cx(b.origem, 20), url: cx(b.url, 400),
            problemas: (Array.isArray(b.problemas) ? b.problemas : []).slice(0, 6).map((p) => ({ tipo: cx(p.tipo, 30), campo: cx(p.campo, 20), trecho: cx(p.trecho, 200), fonte: cx(p.fonte, 200), motivo: cx(p.motivo, 200) })),
            rascunho: { titulo: cx(r.titulo, 200), buddy: cx(r.buddy, 600), corpo: cx(r.corpo, 4000), impacto: cx(r.impacto, 500) } });
        }
      }
      return Response.json({ ok: true });
    }
    if (url.pathname === '/tecnica' && request.method === 'POST') {
      const d = await request.json();
      if (d && d.hash) {
        const ant = await this.state.storage.get('tec:' + d.hash);
        const vale = ant && typeof ant === 'object' && Date.now() - (ant.t || 0) <= 24 * 3600000;
        await this.state.storage.put('tec:' + d.hash, {
          t: Date.now(), n: vale ? (ant.n || 1) + 1 : 1, e: String(d.erro || '').slice(0, 120),
          ti: d.titulo ? String(d.titulo).slice(0, 140) : undefined, f: d.fonte ? String(d.fonte).slice(0, 40) : undefined
        });
      }
      return Response.json({ ok: true });
    }
    if (url.pathname === '/rejeicoes' && url.searchParams.get('v') === '3') {
      const lim3d = Date.now() - 3 * 86400000, lim1d = Date.now() - 86400000, rej = {}, tec = {}, velhos = [];
      (await this.state.storage.list({ prefix: 'rej:' })).forEach((v, k) => {
        const t = typeof v === 'number' ? v : (v && v.t) || 0;
        const c = v && v.c === 'definitiva' ? 'definitiva' : 'corrigivel';
        const desde = c === 'definitiva' ? BUDDY_IA_REJ_VALIDA_DESDE : BUDDY_IA_REJ_CORRIGIVEL_DESDE;
        if (t < lim3d) velhos.push(k);
        else if (t >= desde) rej[k.slice(4)] = { c, n: (v && v.n) || 1, t, m: (v && v.m) || [] };
      });
      (await this.state.storage.list({ prefix: 'tec:' })).forEach((v, k) => {
        if (!v || (v.t || 0) < lim1d) velhos.push(k); else tec[k.slice(4)] = { n: v.n || 1, t: v.t, e: v.e };
      });
      if (velhos.length) await this.state.storage.delete(velhos.slice(0, 128));
      return Response.json({ rej, tec });
    }
    if (url.pathname === '/tecnicas') {
      const lim1d = Date.now() - 86400000, tec = {};
      (await this.state.storage.list({ prefix: 'tec:' })).forEach((v, k) => { if (v && (v.t || 0) >= lim1d) tec[k.slice(4)] = v; });
      return Response.json(tec);
    }
    if (url.pathname === '/tecnica') {
      if (request.method === 'DELETE') { await this.state.storage.delete('tec:' + (url.searchParams.get('hash') || '')); return Response.json({ ok: true }); }
      const v = await this.state.storage.get('tec:' + (url.searchParams.get('hash') || ''));
      return Response.json(v === undefined ? null : v);
    }
    if (url.pathname === '/rejeicoes') {
      // Reprovações do redator anterior (llama-3.3) não valem para o atual:
      // a matéria volta a ser avaliada uma vez pelo mesmo gate.
      const lim3d = Date.now() - 3 * 86400000, vivos = {}, velhos = [];
      (await this.state.storage.list({ prefix: 'rej:' })).forEach((v, k) => {
        const t = typeof v === 'number' ? v : (v && v.t) || 0;
        const c = v && v.c === 'definitiva' ? 'definitiva' : 'corrigivel';
        const desde = c === 'definitiva' ? BUDDY_IA_REJ_VALIDA_DESDE : BUDDY_IA_REJ_CORRIGIVEL_DESDE;
        if (t < lim3d) velhos.push(k);
        else if (t >= desde) vivos[k.slice(4)] = url.searchParams.get('detalhe') === '1' ? Object.assign({ c, n: 1 }, typeof v === 'object' ? v : { t })
          : { c, n: (v && v.n) || 1, t, m: (v && v.m) || [] };
      });
      if (velhos.length) await this.state.storage.delete(velhos.slice(0, 128));
      return Response.json(url.searchParams.get('v') === '2' || url.searchParams.get('detalhe') === '1' ? vivos : Object.keys(vivos));
    }
    if (url.pathname === '/bloqueadas') {
      const lim = Date.now() - 30 * 86400000, out = [];
      for (const [k, v] of await this.state.storage.list({ prefix: 'bloq:' })) {
        if (!v || v.t < lim) { await this.state.storage.delete(k); continue; }
        out.push(Object.assign({ hash: k.slice(5) }, v));
      }
      return Response.json(out.sort((a, b) => b.t - a.t));
    }
    if (url.pathname === '/rejeicao') {
      const v = await this.state.storage.get('rej:' + (url.searchParams.get('hash') || ''));
      return Response.json(v === undefined ? null : v);
    }
    if (url.pathname === '/fonte') {
      const v = await this.state.storage.get('fonte:' + (url.searchParams.get('hash') || ''));
      return v ? Response.json(v) : Response.json({ ok: false }, { status: 404 });
    }
    if (url.pathname === '/arquivo-contagem') {
      const m = await this.state.storage.list({ prefix: 'fonte:' });
      return Response.json({ arquivadas: m.size });
    }
    if (url.pathname === '/rodar') {
      const limite = Math.min(parseInt(url.searchParams.get('limite') || '3', 10) || 3, 8);
      return Response.json(await this.rodar(limite, url.searchParams.get('ignorar_teto') === '1'));
    }
    return Response.json({ ok: true, ultimo: (await this.state.storage.get('ultimo')) || null, feitos_hoje: (await this.state.storage.get('feitos:' + new Date().toISOString().slice(0, 10))) || 0 });
  }
  async alarm() {
    try { await this.rodar(BUDDY_IA_POR_ALARME, false); }
    catch (e) { console.error('[BuddyIAPoller] erro, ignorado com segurança:', e && e.message); }
    await this.state.storage.setAlarm(Date.now() + BUDDY_IA_INTERVALO_MS);
  }
}
async function garantirBuddyIAPollerAtivo(env) {
  if (!env.BUDDY_IA_DO) return;
  try { await env.BUDDY_IA_DO.get(env.BUDDY_IA_DO.idFromName('global')).fetch('https://buddy-ia.interno/status'); } catch { /* best effort */ }
}
/* ==== CAMADA IA 2.1: FIM ==== */

/* Mesmo acontecimento depois da redação (gêmea). Regra original (2026-10-17):
   Buddy >= 0,6, ou Buddy >= 0,4 E corpo >= 0,4. Auditoria de 16/12/2026:
   8 pares reais do mesmo fato escaparam porque as redações divergem
   (ExxonMobil/Búzios, Equinor+Galp/Rodocrosita, Morpho/FZA-M-59…). O que
   eles têm em comum são ÂNCORAS FACTUAIS: números específicos (690 km²,
   15,52%, 2.886 m) e códigos de unidade/bloco (P-77, FZA-M-59). Cláusula
   nova, calibrada em 307 pares do acervo com zero falso positivo: Buddy
   >= 0,4 com >= 2 âncoras em comum, ou Buddy >= 0,25 com título >= 0,5 e
   >= 2 âncoras. Afrouxar só o limiar (0,38/0,38) foi descartado: casava
   blocos diferentes do mesmo leilão. Anos e números de 1 dígito não contam. */
function ancorasFato(m) {
  const t = [m.title, m.buddy_summary, m.content].join(' ');
  const s = new Set();
  for (const x of t.match(/\b[PF]-?\s?\d{2,3}\b/gi) || []) s.add('P' + x.replace(/\D/g, ''));
  for (const x of t.match(/\b[A-Z]{2,4}-[A-Z]-\d+\b/g) || []) s.add(x.toUpperCase());
  for (const bruto of t.match(/\d+(?:[.,]\d+)*/g) || []) {
    const x = bruto.replace(/[.,]/g, '');
    if (x.length < 2) continue;
    const n = Number(x);
    if (n >= 2015 && n <= 2035) continue;
    if (n <= 31 && x.length <= 2) continue;
    s.add(x);
  }
  return s;
}
function mesmoEventoRedigido(nova, r) {
  const simMin = (x, y) => Math.min(similaridadeTextos(x, y).contencao, similaridadeTextos(y, x).contencao);
  const sb = simMin(nova.buddy_summary, r.buddy_summary);
  if (sb >= 0.6) return true;
  if (sb >= 0.4 && !!r.content && simMin(nova.content, r.content) >= 0.4) return true;
  if (sb < 0.25) return false;
  const an = ancorasFato(nova), ar = ancorasFato(r);
  let comuns = 0;
  for (const a of an) if (ar.has(a)) comuns++;
  if (comuns < 2) return false;
  // Quality First 1.0 (21/12/2026): muitos fatos em comum (>= 5 âncoras: números, unidades, nomes) com Buddy
  // parecido (>= 0,3) é o mesmo acontecimento contado de outro ângulo — caso real: "Produção brasileira
  // alcança 5,851 milhões de boe/d" × "ANP divulga dados consolidados da produção" (10 âncoras, Buddy 0,36).
  // Calibrado nas 780 matérias publicadas: 0 falso positivo. A régua de "mesmo ciclo/leilão numerado" foi
  // testada e descartada: juntava os lotes distintos do leilão de 07/10 (84 pares, quase todos errados).
  if (comuns >= 5 && sb >= 0.3) return true;
  return sb >= 0.4 || simMin(nova.title, r.title) >= 0.5;
}

async function processarNoticiasComDedupe(env, fonte, noticias, contexto = {}) {
  const recentes = await buscarTitulosRecentes(env, 5);
  const filtradas = [];
  const puladasPorDuplicidade = [];
  const limiar = FONTES_DEDUPE_SENSIVEL.has(fonte)
    ? LIMIAR_SIMILARIDADE_DUPLICATA_FONTE_SECUNDARIA
    : LIMIAR_SIMILARIDADE_DUPLICATA;

  for (const item of noticias) {
    const parecida = recentes.find(
      (r) => r.original_url !== item.url && mesmoFatoTitulos(r.title, item.title, limiar)
    );

    if (parecida) {
      puladasPorDuplicidade.push({
        titulo: item.title,
        published_at: item.publishedAt || item.published_at || null,
        motivo_exato_da_rejeicao: "DUPLICATE: título semelhante a artigo recente já publicado",
        parecido_com: parecida.title,
        fonte_existente: parecida.image_credit
      });
      continue;
    }

    filtradas.push(item);
  }

  const resultado = await processarNoticias(env, fonte, filtradas, Object.assign({}, contexto, { recentes }));
  resultado.puladas_por_duplicidade = puladasPorDuplicidade;
  return resultado;
}

/* =========================
   PETROBRAS
========================= */

// Petrobras publica artigos "arquivo" (às vezes com anos de idade) nos mesmos
// blocos de dados estruturados da home. Sem isso, matéria antiga entraria no
// Supabase com published_at de hoje, parecendo notícia nova sem ser.
const PETROBRAS_MAX_DIAS_RECENCIA = 45;
/* Live Newsroom (2026-10-20): pauta com mais de 72h não é notícia para a
   redação ao vivo — não gasta leitura nem IA. Sem data no feed, decide
   depois de ler a página. */
const PAUTA_IDADE_MAX_H = 72;
function pautaAntiga(data) {
  const t = data ? new Date(data).getTime() : NaN;
  return Number.isFinite(t) && Date.now() - t > PAUTA_IDADE_MAX_H * 3600000;
}

async function coletarPetrobras(env) {
  validarAmbiente(env);

  const html = await baixarPagina(PETROBRAS_URL);

  const brutos = extrairLinksPetrobras(html);
  const noticias = brutos
    .filter(item => noticiaRelevante(item.title))
    .filter(item => !item.title.toLowerCase().startsWith("aviso de pauta"))
    .slice(0, 5);

  return processarNoticiasComDedupe(env, "Petrobras", noticias, { brutos: brutos.length, formato: brutos.formatoFeed });
}

function extrairLinksPetrobras(html) {
  const encontrados = [];

  /*
    A Agência Petrobras (agencia.petrobras.com.br) parou de manter o texto
    visível da matéria dentro da própria tag <a> — o layout atual separa link
    e título em elementos diferentes, então regex em cima de <a>...</a> não
    encontra praticamente nada (testado: 2 de ~130 links da home).
    A página, porém, expõe os mesmos dados via JSON-LD (schema.org ItemList /
    Article) nos blocos <script type="application/ld+json">, com headline,
    URL (mainEntityOfPage) e datePublished — muito mais estável que depender
    da estrutura visual do HTML.
  */
  const regexScript =
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;

  let match;
  const agora = Date.now();

  while ((match = regexScript.exec(html)) !== null) {
    let dados;
    try {
      dados = JSON.parse(match[1]);
    } catch {
      continue;
    }

    if (!dados || dados["@type"] !== "ItemList" || !Array.isArray(dados.itemListElement)) {
      continue;
    }

    for (const item of dados.itemListElement) {
      const artigo = item && item.item;
      if (!artigo || artigo["@type"] !== "Article") continue;

      const title = limparTexto(artigo.headline || "");
      let href = artigo.mainEntityOfPage || artigo.url || "";

      if (!title || title.length < 15 || !href) continue;

      if (href.startsWith("/")) {
        href = "https://agencia.petrobras.com.br" + href;
      }

      if (!href.startsWith("https://agencia.petrobras.com.br/")) continue;

      if (
        href === PETROBRAS_URL ||
        href.includes("/listar-editoria") ||
        href.includes("/tags/")
      ) {
        continue;
      }

      if (artigo.datePublished) {
        const publicadoEm = new Date(artigo.datePublished).getTime();
        const diasAtras = (agora - publicadoEm) / (1000 * 60 * 60 * 24);
        if (!Number.isNaN(diasAtras) && diasAtras > PETROBRAS_MAX_DIAS_RECENCIA) {
          continue;
        }
      }

      adicionarUnico(encontrados, {
        title,
        url: href,
        source: "Petrobras",
        publishedAt: artigo.datePublished || null
      });
    }
  }

  return encontrados;
}

/* =========================
   PROCESSAMENTO
========================= */

async function processarNoticias(env, fonte, noticias, contexto = {}) {
  const resultado = {
    ok: true,
    fonte,
    ...(contexto.formato ? { formato_feed: contexto.formato } : {}),
    // "brutos" = tudo que o parser achou na página/API antes do filtro de
    // relevância; "encontradas" (nome histórico, mantido) = só o que passou
    // no filtro e chegou até aqui pra ser processado (ver seção F, 2026-09-17).
    brutos: typeof contexto.brutos === "number" ? contexto.brutos : noticias.length,
    encontradas: noticias.length,
    descartadas_relevancia: typeof contexto.brutos === "number" ? Math.max(0, contexto.brutos - noticias.length) : 0,
    rejeitadas_data: 0,
    recentes_6h: noticias.filter(item => {
      const d = item.publishedAt || item.published_at;
      const h = d ? (Date.now() - new Date(d).getTime()) / 3600000 : Infinity;
      return Number.isFinite(h) && h >= 0 && h <= 6;
    }).length,
    recentes_12h: noticias.filter(item => {
      const d = item.publishedAt || item.published_at;
      const h = d ? (Date.now() - new Date(d).getTime()) / 3600000 : Infinity;
      return Number.isFinite(h) && h >= 0 && h <= 12;
    }).length,
    recentes_24h: noticias.filter(item => {
      const d = item.publishedAt || item.published_at;
      const h = d ? (Date.now() - new Date(d).getTime()) / 3600000 : Infinity;
      return Number.isFinite(h) && h >= 0 && h <= 24;
    }).length,
    recentes_rejeitadas: [],
    inseridas: 0,
    duplicadas: 0,
    bloqueadas_idioma: 0,
    traduzidas: 0,
    falhas_traducao: 0,
    noticias: []
  };

  // Verifica todas as URLs em um único fetch para evitar N+1 subrequests.
  gastarOrcamento(env, CUSTO_FONTE);
  const urlsExistentes = await filtrarUrlsExistentes(env, noticias.map(i => i.url));

  for (const item of noticias) {
    let hashItem = null;
    let reservado = 0;
    const gasto = { n: 0 };
    try {
      const existe = urlsExistentes.has(item.url);

      // Correção 2026-09-17 (auditoria de frescor, causa raiz comprovada via
      // /run-novas-fontes ao vivo): duplicata reconfirmada NÃO re-baixa a
      // matéria nem faz PATCH — cada duplicata custava 3 subrequests
      // (existe + lerNoticia + atualizarArtigo) mesmo sem nenhuma mudança de
      // conteúdo. Com 5 fontes no mesmo scheduled() (Grupo B), isso esgotava
      // o limite de subrequests do Worker antes de processar as últimas
      // fontes da lista (ANTAQ), descartando silenciosamente matéria NOVA e
      // relevante ("Too many subrequests by single Worker invocation",
      // reproduzido ao vivo). Duplicata só precisa do 1 subrequest de
      // verificação; o registro já existe no Supabase com os dados corretos
      // da primeira inserção.
      if (existe) {
        resultado.duplicadas++;

        resultado.noticias.push({
          titulo: item.title,
          status: "duplicada"
        });

        continue;
      }


      // Pauta velha não gasta leitura nem IA (filtro barato antes de tudo).
      if (pautaAntiga(item.publishedAt)) {
        resultado.antigas = (resultado.antigas || 0) + 1;
        resultado.noticias.push({ titulo: item.title, status: "antiga", fonte });
        continue;
      }
      // Brasil primeiro: internacional de rotina para aqui, sem custo (decisão pelo título).
      if (FONTES_IDIOMA_EN.has(fonte)) {
        const sel = selecaoInternacional(item.title);
        if (!sel.publicar) {
          resultado.internacional_rotina = (resultado.internacional_rotina || 0) + 1;
          resultado.noticias.push({ titulo: item.title, status: 'internacional_rotina', fonte });
          continue;
        }
      }
      // P0 31/10: memória ANTES de baixar a página. A chave é sha256(URL),
      // disponível no item do feed — pauta já reprovada não gasta página,
      // banner, tradução nem IA (antes: 2–4 subrequests por pauta, por execução).
      hashItem = await sha256(item.url);
      if (!contexto._memoria) {
        gastarOrcamento(env, 1);
        contexto._memoria = await listarMemoriaPautas(env);
        contexto._rejeicoes = contexto._memoria.rej;
      }
      const rejPrevia = contexto._rejeicoes.get(hashItem);
      if (rejPrevia && decisaoMemoriaRejeicao(rejPrevia, (Date.now() - new Date(item.publishedAt).getTime()) / 3600000, Date.now()) === 'bloquear') {
        resultado.editorial_incomplete = (resultado.editorial_incomplete || 0) + 1;
        resultado.noticias.push({ titulo: item.title, status: 'editorial_incomplete', motivo: 'reprovada_recente', classe: rejPrevia.c, fonte });
        continue;
      }
      const decisaoTec = decisaoFalhaTecnica(contexto._memoria.tec.get(hashItem), Date.now());
      if (decisaoTec !== 'tentar') {
        resultado.adiadas_tecnico = (resultado.adiadas_tecnico || 0) + 1;
        resultado.noticias.push({ titulo: item.title, status: decisaoTec === 'esgotado' ? 'tecnico_esgotado' : 'adiada_tecnico', erro: (contexto._memoria.tec.get(hashItem) || {}).e, fonte });
        continue;
      }
      // Pipeline v2: + Radar, histórico OWNews e documento primário (até 3 subrequests).
      const v2 = PIPELINE_V2_ATIVO || !!env.__v2;
      const custo = (FONTES_IDIOMA_EN.has(fonte) ? CUSTO_PAUTA_EN : CUSTO_PAUTA_PT) + (v2 ? CUSTO_CONTEXTO_V2 : 0);
      if (!reservarOrcamento(env, custo)) {
        resultado.adiadas_orcamento = (resultado.adiadas_orcamento || 0) + 1;
        resultado.noticias.push({ titulo: item.title, status: 'adiada_orcamento', fonte });
        continue;
      }
      reservado = custo;
      gasto.n++;
      const detalhes = await lerNoticia(item.url, fonte);
      let dataEditorial = escolherDataEditorial(detalhes.publishedAt, item.publishedAt);
      if (!dataEditorial || !Number.isFinite(new Date(dataEditorial).getTime())) {
        resultado.rejeitadas_data++;
        throw new Error("ERRO_DATA: fonte sem data editorial verificável");
      }
      if (pautaAntiga(dataEditorial)) {
        resultado.antigas = (resultado.antigas || 0) + 1;
        resultado.noticias.push({ titulo: item.title, status: "antiga", fonte });
        continue;
      }
      // Data no futuro (fuso da fonte rotulado errado): vale a hora da
      // descoberta, nunca uma hora que ainda não chegou.
      if (new Date(dataEditorial).getTime() > Date.now() + 15 * 60000) {
        dataEditorial = new Date().toISOString();
        resultado.datas_futuras = (resultado.datas_futuras || 0) + 1;
      }

      // Anti-repetição de imagem (ver IMAGENS_BANNER_CONHECIDAS acima): só
      // consulta a Supabase quando existe uma image_url candidata — nunca
      // gasta subrequest à toa em matéria que já não tem foto própria.
      // Qualquer caminho (og:image, RSS, JSON-LD) chega aqui: entidade HTML
      // na URL ("&amp;") gera link quebrado — normaliza antes de gravar.
      let imageUrlValidada = detalhes.imageUrl ? decodificarEntidadesUrl(detalhes.imageUrl) : null;
      let imagemDescartadaPorRepeticao = false;
      if (imageUrlValidada) {
        gasto.n++;
        const ehBannerRepetido = await imagemPareceBannerRepetidoDaFonte(env, imageUrlValidada, detalhes.imageCredit);
        if (ehBannerRepetido) {
          imageUrlValidada = null;
          imagemDescartadaPorRepeticao = true;
        }
      }
      if (imageUrlValidada) {
        gasto.n++;
        const im = await validarImagemRemota(imageUrlValidada);
        if (!im.ok) {
          resultado.imagem_recusada = (resultado.imagem_recusada || 0) + 1;
          (resultado.imagens_recusadas_motivos = resultado.imagens_recusadas_motivos || []).push(im.motivo);
          imageUrlValidada = null;
        }
      }

      // Corrigido em 2026-09-19 (achado ao vivo com Sindipetro NF/FUP): o
      // sufixo de fonte (" - SindipetroNF", " | FUP - Federação Única dos
      // Petroleiros") NÃO vinha do RSS (esse já é limpo, ver
      // extrairItensRSSGenerico) — vinha do og:title/<h1> da PRÓPRIA
      // página do artigo, extraído aqui em detalhes.title, que sempre
      // vence item.title (RSS) quando presente. A limpeza anterior só
      // cobria o caminho RSS; título final agora é limpo aqui, no ponto
      // único de montagem, não importa de qual extração ele veio.
      const tituloFinal = normalizarTituloAllCaps(limparSufixoFonte(detalhes.title || item.title, fonte));

      // Tradução PT-BR para fontes EN: título e resumo traduzidos antes de
      // inserir. Se título detectado como EN e tradução falhar: artigo
      // bloqueado (não publicado em inglês silenciosamente).
      // Corrigido em 2026-09-28 (auditoria Missão-Mãe): detectarIdiomaEN()
      // usava lista de palavras-função (the/and/for...) que não cobre todos
      // os títulos EN — "Electrical fault triggers rig intervention", "ACUA
      // Ocean, Forssea Robotics Conduct..." etc. passavam sem ser detectados
      // como EN e eram publicados em inglês. Para FONTES_IDIOMA_EN (fontes
      // conhecidas como 100% EN), a presença de diacrítico PT (ã/é/ç etc.)
      // é condição suficiente para confirmar "já está em PT"; qualquer título
      // sem diacrítico PT DEVE ser tratado como EN e traduzido — sem depender
      // de lista de palavras que é inerentemente incompleta.
      // Corrigido em 2026-10-31 (post em inglês no Instagram): a regra "tem
      // acento → já é PT" deixava passar "Petrobras hits paydirt ... Amapá
      // waters" (o "á" de Amapá). Agora decide o idioma real (idiomaTexto),
      // confere o resultado da tradução e, se o resumo não puder ser
      // traduzido, ele sai vazio (nunca em inglês). Barreira final abaixo.
      let tituloPublicado = tituloFinal;
      let resumoPublicado = detalhes.summary;
      const fonteEN = FONTES_IDIOMA_EN.has(fonte);
      if (precisaTraduzir(tituloFinal, fonteEN)) {
        gasto.n++;
        const trad = await traduzirTituloParaPT(env, tituloFinal);
        if (!trad || textoEmIngles(trad)) {
          resultado.bloqueadas_idioma++;
          resultado.falhas_traducao++;
          resultado.noticias.push({ titulo: tituloFinal, status: "bloqueada_idioma_en", fonte });
          continue;
        }
        tituloPublicado = restaurarSiglas(tituloFinal, trad);
        resultado.traduzidas++;
      }
      if (precisaTraduzir(resumoPublicado, fonteEN)) {
        gasto.n++;
        const tradRes = await traduzirResumoParaPT(env, resumoPublicado);
        resumoPublicado = tradRes && !textoEmIngles(tradRes) ? tradRes : null;
      }

      const artigo = {
        title: tituloPublicado,
        original_url: item.url,
        original_published_at: dataEditorial,
        summary: resumoPublicado,
        // Fontes 100% EN: body nunca é armazenado em inglês — usa resumo PT já traduzido.
        // Fontes PT: corpo extraído normalmente.
        content: FONTES_IDIOMA_EN.has(fonte) ? resumoPublicado : (detalhes.content || detalhes.summary),
image_url: imageUrlValidada,
image_caption: imageUrlValidada ? (detalhes.imageCaption || null) : null,
image_credit: detalhes.imageCredit || null,
slug: criarSlug(tituloPublicado),
        hash: hashItem,
        status: "published",
        is_sensitive: false,
        published_at: new Date(dataEditorial).toISOString()
      };

      // Automação Editorial 2.0: classificar risco antes de publicar
      let risco = classificarRiscoEditorial(artigo);
      if (risco.nivel === 'SENSIVEL') {
        // O banco não aceita 'draft' (articles_status_check): a matéria era
        // recusada na gravação e voltava a gastar IA a cada execução. Retida =
        // 'rejected' + is_sensitive + "[RETIDO:" no score_reason — fora do ar,
        // na fila /revisao, e publicada só por decisão humana.
        artigo.status = 'rejected';
        artigo.is_sensitive = true;
      }

      const { editorial_score, score_reason } = calcularEditorialScore(artigo);
      artigo.editorial_score = editorial_score;
      artigo.score_reason = risco.nivel === 'SENSIVEL'
        ? '[RETIDO:' + risco.motivo + '] ' + score_reason
        : score_reason;

      // P0.1 Editorial Gate: ambos os campos obrigatórios para publicação normal.
      // Artigos sem buddy_summary E why_it_matters não entram como matéria editorial.
      //
      // Fontes EN (FONTES_IDIOMA_EN): o campo artigo.content é intencionalmente
      // o resumo PT traduzido (body em inglês não é armazenado). Para o gate,
      // passamos o body EN bruto como material — gerarImpactoOffshoreFallback
      // reconhece termos técnicos em inglês (FPSO, subsea, drillship, etc.) e
      // gerarBuddySummaryFallback extrai frases inglesas que então traduzimos.
      // O artigo armazenado continua com content=resumo PT (comportamento inalterado).
      const corpoEnParaGate = FONTES_IDIOMA_EN.has(fonte)
        ? (detalhes.content && detalhes.content.length > (artigo.summary || '').length + 50 ? detalhes.content : null)
        : null;
      const artigoParaGate = corpoEnParaGate
        ? { ...artigo, content: corpoEnParaGate }
        : artigo;
      // Missão AdSense 2.1 — gate editorial com IA + QUALIDADE EDITORIAL 2.1.
      // Antes: Buddy = frases copiadas da fonte; impacto = template. Agora:
      // Buddy escrito por IA a partir da matéria e aprovado pelo gate
      // (sem cópia, sem boilerplate, números conferidos); impacto opcional.
      // Sem Buddy válido -> não publica (editorial_incomplete). Falha técnica
      // da IA -> não publica agora; a matéria segue no feed e é tentada de
      // novo na próxima coleta (dedupe é pelo banco). Fora do escopo -> descarta.
      // Missão Editorial Original 4.0: a IA escreve a matéria OWNews inteira
      // (Buddy + corpo próprio + impacto). O texto da fonte é arquivado no
      // storage do BuddyIAPoller e NÃO vai para articles.content.
      const materialFonte = corpoEnParaGate || artigo.content || artigo.summary;
      // Reprovada no gate nos últimos 3 dias: não gasta IA de novo a cada
      // ciclo (cota diária gratuita de Workers AI é da conta inteira).
      if (!contexto._rejeicoes) contexto._rejeicoes = (await listarMemoriaPautas(env)).rej;
      const rejAnterior = contexto._rejeicoes.get(artigo.hash);
      const decisaoRej = decisaoMemoriaRejeicao(rejAnterior, (Date.now() - new Date(dataEditorial).getTime()) / 3600000, Date.now());
      if (decisaoRej === 'bloquear') {
        resultado.editorial_incomplete = (resultado.editorial_incomplete || 0) + 1;
        resultado.noticias.push({ titulo: artigo.title, status: 'editorial_incomplete', motivo: 'reprovada_recente', classe: rejAnterior.c, fonte });
        continue;
      }
      // Recuperação: uma redação dirigida pelos motivos da reprovação anterior
      // (mesmo gate, mesma 2ª tentativa — custa 1 chamada de IA, não 2).
      const recuperacao = decisaoRej === 'recuperar';
      if (recuperacao) resultado.recuperacoes = (resultado.recuperacoes || 0) + 1;
      // Pipeline v2: pacote de contexto verificável ANTES da redação (fato + Radar + cobertura
      // anterior do OWNews + documento oficial) e fidelidade ao título original da fonte.
      const pacote = v2 ? await montarPacoteContexto(env, { fonte, tituloOriginal: item.title, titulo: tituloPublicado, resumo: resumoPublicado || artigo.summary, linksPrimarios: detalhes.linksPrimarios, url: item.url, gasto }) : null;
      const opIA = Object.assign({ tituloTraduzido: tituloPublicado !== tituloFinal }, v2 ? { contexto: blocoContextoRedacao(pacote), tituloOriginal: item.title } : {});
      let camadaIA = recuperacao
        ? await gerarCamadaEditorialIA(env, Object.assign({}, artigo, { _motivos: (rejAnterior.m || []).join(',') || 'reprovada' }), materialFonte, 2, opIA)
        : await gerarCamadaEditorialIA(env, artigo, materialFonte, 1, opIA);
      // Barreira de fidelidade (P0 03/11): o texto aprovado pelo gate é conferido contra a FONTE.
      // BLOCK na 1ª redação → uma 2ª, com o erro e o trecho da fonte; conferida de novo. Sem loop.
      let fid = null;
      if (camadaIA.ok) {
        const fonteFid = 'VEÍCULO DA FONTE: ' + fonte + '\nTÍTULO DA FONTE: ' + String(item.title || '') + '\n' + String(materialFonte || '').slice(0, 5000) + (opIA.contexto ? '\n\n' + opIA.contexto : '');
        const camposFid = (c) => ({ titulo: c.titulo || artigo.title, buddy: c.buddy_summary, corpo: c.corpo, impacto: c.why_it_matters, resumo: artigo.summary });
        gasto.n++;
        fid = await barreiraFidelidade(env, fonteFid, camposFid(camadaIA));
        if (fid.veredito === 'BLOCK' && fid.origem !== 'erro' && camadaIA.tentativas === 1) {
          resultado.fid_regeneradas = (resultado.fid_regeneradas || 0) + 1;
          const r2 = await gerarCamadaEditorialIA(env, Object.assign({}, artigo, { _motivos: 'fidelidade:' + fid.problemas.map((p) => p.tipo).join('+'), _fidelidade: dicaFidelidade(fid) }), materialFonte, 2, opIA);
          gasto.n++;
          if (r2.ok) { gasto.n++; const f2 = await barreiraFidelidade(env, fonteFid, camposFid(r2)); camadaIA = r2; fid = f2; camadaIA.tentativas = 2; }
        }
        const k = fid.origem === 'erro' ? 'erro' : fid.veredito.toLowerCase();
        resultado['fid_' + k] = (resultado['fid_' + k] || 0) + 1;
        console.log(JSON.stringify({ evento: fid.veredito === 'BLOCK' ? 'editorial_validation_blocked' : 'editorial_validation_passed', veredito: fid.veredito, origem: fid.origem, reason: (fid.problemas || []).map((p) => p.tipo).join(',') || fid.erro || null, hash: artigo.hash, fonte }));
        if (fid.veredito === 'BLOCK') {
          camadaIA = fid.origem === 'erro'
            ? { ok: false, erro: 'fidelidade:' + fid.erro, tentativas: camadaIA.tentativas }
            : { ok: false, relacao: camadaIA.relacao, motivos: ['fidelidade:' + [...new Set(fid.problemas.filter((p) => p.campo !== 'resumo').map((p) => p.tipo))].join('+')], motivo_legivel: fid.motivo, tentativas: camadaIA.tentativas,
                bloqueio: { motivo: fid.motivo, origem: fid.origem, problemas: fid.problemas, url: artigo.original_url, rascunho: { titulo: camadaIA.titulo || artigo.title, buddy: camadaIA.buddy_summary, corpo: camadaIA.corpo, impacto: camadaIA.why_it_matters } } };
        // summary é NOT NULL no banco: null derrubava a gravação (23502 — 3 matérias aprovadas perdidas
        // em 04/11, incidente "Giro vazio"). Lead da fonte suspeito sai do ar com o texto neutro de sempre.
        } else if (fid.removerResumo) artigo.summary = `Informação publicada por ${fonte}.`;
      }
      if (!(camadaIA.motivos || []).includes('sem_material')) gasto.n += camadaIA.tentativas || 1;
      // sem_material reprova ANTES de chamar a IA: não é avaliação do redator.
      if (!camadaIA.erro && !(camadaIA.motivos || []).includes('sem_material')) {
        resultado.ia_avaliadas = (resultado.ia_avaliadas || 0) + 1;
        if (camadaIA.ok) resultado.ia_aprovadas = (resultado.ia_aprovadas || 0) + 1;
        if (camadaIA.tentativas === 2) resultado.ia_segunda = (resultado.ia_segunda || 0) + 1;
        if (recuperacao && camadaIA.ok) resultado.recuperadas = (resultado.recuperadas || 0) + 1;
      }
      if (camadaIA.erro) {
        gasto.n++;
        resultado.tecnicas = (resultado.tecnicas || 0) + 1;
        await registrarFalhaTecnica(env, artigo.hash, 'ia:' + camadaIA.erro, { titulo: artigo.title, fonte });
      }
      const classeRep = !camadaIA.ok && !camadaIA.erro ? classeReprovacao(camadaIA.motivos) : null;
      if (classeRep) {
        gasto.n++;
        await registrarRejeicao(env, artigo.hash, classeRep, { motivos: camadaIA.motivos, titulo: artigo.title, fonte, bloqueio: camadaIA.bloqueio });
        resultado[classeRep === 'definitiva' ? 'rep_definitiva' : 'rep_corrigivel'] = (resultado[classeRep === 'definitiva' ? 'rep_definitiva' : 'rep_corrigivel'] || 0) + 1;
      }
      if (camadaIA.ok && camadaIA.tentativas === 2 && !recuperacao) resultado.aprovadas_2a = (resultado.aprovadas_2a || 0) + 1;
      if (camadaIA.ok) {
        gasto.n++;
        const arquivado = await arquivarMaterialFonte(env, artigo.hash, { url: artigo.original_url, material: materialFonte, lead: artigo.summary || null, em: new Date().toISOString() });
        if (!arquivado) resultado.arquivo_fonte_falhou = (resultado.arquivo_fonte_falhou || 0) + 1;
        artigo.content = camadaIA.corpo;
        if (camadaIA.titulo) artigo.title = restaurarSiglas(item.title, camadaIA.titulo);
        artigo.buddy_summary = camadaIA.buddy_summary;
        artigo.why_it_matters = camadaIA.why_it_matters;
        artigo.buddy_source = MATERIA_OWNEWS;
        artigo.buddy_reviewed_at = new Date().toISOString();
        // Rastreabilidade (interna, nunca exibida): veredito da barreira e o que ela apontou.
        if (fid && artigo.score_reason && typeof artigo.score_reason === 'object') artigo.score_reason.fidelidade = { v: 1, veredito: fid.veredito, origem: fid.origem, tipos: (fid.problemas || []).map((p) => p.tipo + ':' + p.campo), resumo_removido: !!fid.removerResumo, em: new Date().toISOString() };
        if (v2) {
          const ve = avaliarValorEditorial({ pacote, corpo: camadaIA.corpo, fonte, tituloOriginal: item.title });
          const ed = { versao: 2, fonte_classe: pacote.fonte_classe, valor: ve.valor, usou: ve.usou, radar: pacote.radar.map((e) => e.nome), historico: ve.usou.historico ? pacote.historico : [], primaria: pacote.primaria ? pacote.primaria.url : null };
          if (artigo.score_reason && typeof artigo.score_reason === 'object') artigo.score_reason.editorial = ed;
          resultado.valor = resultado.valor || { HIGH: 0, MEDIUM: 0, LOW: 0 };
          resultado.valor[ve.valor]++;
          for (const k of ['radar', 'historico', 'primaria']) if (ve.usou[k]) resultado['ctx_' + k] = (resultado['ctx_' + k] || 0) + 1;
        }
        // Mesmo acontecimento já publicado a partir de outra fonte (títulos
        // diferentes, fatos iguais): publica como 'duplicada' — fica
        // acessível, mas fora do índice e da Home. Limiar calibrado no
        // acervo (2026-10-17): pares reais >= 0,6; notas distintas <= 0,57.
        // Mesmo fato em fontes de idiomas diferentes (BP/TechnipFMC, 21/10:
        // Buddy 0,45 e corpo 0,40) não chegava a 0,6 no Buddy: Buddy >= 0,4
        // E corpo >= 0,4 também é gêmea (nenhum par distinto no acervo de 45).
        const novaRedigida = { title: artigo.title, buddy_summary: camadaIA.buddy_summary, content: camadaIA.corpo };
        const gemea = (contexto.recentes || []).find((r) => r.buddy_source === MATERIA_OWNEWS && r.buddy_summary && mesmoEventoRedigido(novaRedigida, r));
        if (gemea) { artigo.buddy_source = 'duplicada'; resultado.duplicadas_evento = (resultado.duplicadas_evento || 0) + 1; }
      }

      if (!camadaIA.ok) {
        resultado.editorial_incomplete = (resultado.editorial_incomplete || 0) + 1;
        const _corpo = String(artigo.content || '').trim();
        const _resumo = String(artigo.summary || '').trim();
        const _isCS = !_corpo || _corpo === _resumo || _corpo.length <= _resumo.length + 20;
        const _motivoGate = camadaIA.erro ? 'ia_indisponivel'
          : (camadaIA.motivos || []).includes('fora_escopo') ? 'fora_escopo'
          : (camadaIA.motivos || []).includes('sem_material') ? 'sem_material'
          : (camadaIA.motivos || []).some((m) => m.startsWith('fidelidade:')) ? 'bloqueada_fidelidade'
          : (camadaIA.motivos || []).some((m) => /^titulo:(sentido|sem_entidade|numero)/.test(m)) ? 'titulo_infiel'
          : (camadaIA.motivos || []).some((m) => m.startsWith('titulo:')) ? 'titulo_invalido'
          : _isCS && !corpoEnParaGate ? 'content=summary'
          : 'sem_buddy_valido';
        if (_isCS) resultado.content_summary_count = (resultado.content_summary_count || 0) + 1;
        resultado.noticias.push({
          titulo: artigo.title,
          status: 'editorial_incomplete',
          motivo: _motivoGate,
          motivos_ia: camadaIA.motivos || (camadaIA.erro ? [camadaIA.erro] : []),
          ...(camadaIA.motivo_legivel ? { motivo_legivel: camadaIA.motivo_legivel } : {}),
          classe: classeRep,
          tentativas: camadaIA.tentativas || null,
          fonte
        });
        continue;
      }

      // Quality First 1.0 (21/12/2026): triagem de escopo ANTES de publicar, com o texto já redigido
      // (título, corpo, Buddy — o impacto da IA não conta como evidência). O veredito fica no score_reason
      // para auditoria; o que pede olho humano (ANP de outro país; release promocional de fonte nacional
      // não oficial) é retido na fila /revisao, como as sensíveis. Sem ligação com o Brasil a nota segue
      // publicada (o portal não a indexa) — notícia internacional relevante nunca é bloqueada aqui.
      if (artigo.buddy_source === MATERIA_OWNEWS) {
        const tri = triagemEditorial({ titulo: artigo.title, corpo: artigo.content, buddy: artigo.buddy_summary, fonte });
        if (artigo.score_reason && typeof artigo.score_reason === 'object') artigo.score_reason.triagem = { v: 1, indexavel: tri.indexavel, motivos: tri.motivos, ligacao: tri.ligacao, revisar: tri.revisar, release: tri.release, declaracao: tri.declaracao };
        if (!tri.indexavel) resultado.triagem_fora_indice = (resultado.triagem_fora_indice || 0) + 1;
        if (tri.revisar && !artigo.is_sensitive) {
          artigo.status = 'rejected';
          artigo.is_sensitive = true;
          if (!risco || risco.nivel !== 'SENSIVEL') risco = { nivel: 'SENSIVEL', motivo: 'TRIAGEM_' + tri.revisar.toUpperCase() };
          artigo.score_reason = '[RETIDO:' + risco.motivo + '] ' + (typeof artigo.score_reason === 'object' ? JSON.stringify(artigo.score_reason) : String(artigo.score_reason || ''));
        }
      }

      // Barreira final de idioma: nenhum campo público sai em inglês (título,
      // resumo, Buddy, impacto, corpo) — vale para todas as fontes e para o
      // título reescrito pela IA. A pauta não é gravada e volta na próxima coleta.
      const campoEN = campoPublicoEmIngles(artigo);
      if (campoEN) {
        resultado.bloqueadas_idioma++;
        resultado.noticias.push({ titulo: artigo.title, status: "bloqueada_idioma_en", campo: campoEN, fonte });
        continue;
      }

      let erroInsercao = null;
      gasto.n++;
      try {
        await inserirArtigo(env, artigo);
      } catch(e) {
        if (String(e.message).includes('42703') || String(e.message).includes('does not exist')) {
          // Colunas buddy_summary/why_it_matters ausentes: insere sem elas.
          delete artigo.buddy_summary;
          delete artigo.why_it_matters;
          delete artigo.buddy_source;
          delete artigo.buddy_reviewed_at;
          gasto.n++;
          await inserirArtigo(env, artigo);
          erroInsercao = 'migracao_pendente';
        } else {
          throw e;
        }
      }
      if (erroInsercao) resultado.migracao_pendente = true;

      if (artigo.is_sensitive) {
        resultado.retidas = (resultado.retidas || 0) + 1;
        resultado.noticias.push({ titulo: artigo.title, status: 'retida_para_revisao', motivo: risco.motivo, fonte });
        continue;
      }

      resultado.inseridas++;
      const classe = artigo.buddy_source === 'duplicada' ? 'D' : classeEditorial(fonte, item.title);
      resultado['classe_' + classe] = (resultado['classe_' + classe] || 0) + 1;
      if (!artigo.image_url) resultado.sem_imagem = (resultado.sem_imagem || 0) + 1; // portal mostra a capa institucional
      if (artigo.buddy_summary) resultado.com_buddy = (resultado.com_buddy || 0) + 1;
      if (artigo.why_it_matters) resultado.com_impacto = (resultado.com_impacto || 0) + 1;

      resultado.noticias.push({
        titulo: artigo.title,
        status: "inserida",
        imagem_descartada_por_repeticao: imagemDescartadaPorRepeticao || undefined,
        tem_buddy: !!artigo.buddy_summary,
        tem_impacto: !!artigo.why_it_matters
      });

    } catch (erro) {
      // Falha técnica (leitura, gravação recusada, data): não é reprovação.
      // Vai para a memória técnica com backoff — sem ela, uma pauta que o
      // banco recusa voltava a gastar página + IA em toda execução.
      resultado.tecnicas = (resultado.tecnicas || 0) + 1;
      if (/gravar|insert|inserir|supabase|23505|23514|violates/i.test(String(erro.message))) resultado.insercao_falhou = (resultado.insercao_falhou || 0) + 1;
      if (hashItem) { gasto.n++; await registrarFalhaTecnica(env, hashItem, erro.message, { titulo: item.title, fonte }); }
      resultado.noticias.push({
        titulo: item.title,
        status: "erro",
        erro: erro.message
      });
    } finally {
      devolverOrcamento(env, reservado, gasto.n);
    }
  }

  return resultado;
}

/* =========================
   LEITURA DA MATÉRIA
========================= */

async function lerNoticia(url, fonte) {
  const html = await baixarPagina(url);

  const title =
    meta(html, "og:title") ||
    limparTexto(
      (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || ""
    );

  let summary =
    meta(html, "description") ||
    meta(html, "og:description");

  summary = limparTexto(summary);

  // Correção 2026-09-18 (auditoria da Missão Mestre): o fallback era um
  // ternário só Petrobras/ANP — qualquer outra fonte (IBAMA, Marinha,
  // ANTAQ, PPSA, EPE, MME, futuras fontes) com resumo curto/ausente saía
  // do pipeline com a frase da ANP, atribuindo à ANP uma matéria que nunca
  // foi dela. Fallback agora é genérico e nomeia a fonte real; texto fixo
  // só permanece pras duas fontes que já tinham frase própria specific.
  if (!summary || summary.length < 40) {
    if (fonte === "Petrobras") {
      summary = "Informação publicada pela Agência Petrobras sobre atividades e projetos do setor de energia, petróleo e gás.";
    } else if (fonte === "ANP") {
      summary = "Informação publicada pela Agência Nacional do Petróleo, Gás Natural e Biocombustíveis sobre o setor de petróleo e gás.";
    } else {
      summary = `Informação publicada por ${fonte}.`;
    }
  }

  // OWNews guarda apenas resumo curto, não o conteúdo integral.
  if (summary.length > 500) {
    summary = summary.slice(0, 497).trim() + "...";
  }

  let conteudoExtraido = extrairConteudoMateria(html);
  if (conteudoExtraido.length < 300) conteudoExtraido = (await conteudoGovBrVolto(url)) || conteudoExtraido;

  // Nível 1: og:image / twitter:image / <picture> / <img> dentro do <article>
  // (já filtra logo/ícone institucional — extrairImagemPrincipal).
  let imagemPrincipal = extrairImagemPrincipal(html, url);
  let imageCaption = null;

  // Nível 2: metadata estruturada (JSON-LD) da própria página. Só vira a
  // imagem escolhida quando o Nível 1 não achou nada (ex.: páginas de vídeo
  // da Petrobras, sem <img> normal, só um bloco ImageObject/NewsArticle).
  // Quando o Nível 1 já achou imagem, ainda aproveitamos a legenda real do
  // JSON-LD (caption/description), que hoje nunca era capturada.
  const viaJsonLd = extrairImagemJsonLd(html, url);
  if (!imagemPrincipal && viaJsonLd) {
    imagemPrincipal = viaJsonLd.url;
    imageCaption = viaJsonLd.caption;
  } else if (imagemPrincipal && viaJsonLd && viaJsonLd.caption) {
    imageCaption = viaJsonLd.caption;
  }

return {
  title,
  summary,
  content: conteudoExtraido || summary,
  imageUrl: imagemPrincipal,
  imageCaption,
  imageCredit: fonte,
  publishedAt: extrairData(html),
  linksPrimarios: extrairLinksPrimarios(html, url)
};
} function extrairConteudoMateria(html) {
  const article = html.match(/<article[^>]*>([\s\S]*?)<\/article>/i);
  const texto = paragrafosMateria(article && article[1] ? article[1] : html, false);
  if (texto.length >= 300) return texto;
  // 14/11/2026: no Sindipetro-NF (Elementor) o 1º <article> é um card de "posts relacionados" (466 caracteres,
  // nenhum <p>) e o texto fica num widget fora de qualquer <article> — 4 pautas de plataforma (P-51, P-38)
  // morreram como "sem_material" em 7 dias. Com o <article> vazio, tenta o contêiner de conteúdo do post,
  // só com parágrafos contíguos (para no fim do texto; não engole rodapé/endereços).
  // 21/11/2026: PetroNotícias (sem <article>, corpo em <div class="entry"> num único parágrafo de 1.718
  // caracteres) virava "sem_material" — o teto de 1.400 por parágrafo existe contra JS no HTML inteiro, não aqui.
  const i = html.search(/class="(?:[^"]*\b(?:elementor-widget-theme-post-content|entry-content|post-content|td-post-content|article-body|single-content)\b[^"]*|entry)"/i);
  if (i < 0) return texto;
  const doConteiner = paragrafosMateria(html.slice(i), true);
  return doConteiner.length > texto.length ? doConteiner : texto;
}
function paragrafosMateria(area, contiguos) {
  const paragrafos = [];
  const regex = /<p[^>]*>([\s\S]*?)<\/p>/gi;
  let match, fimAnterior = -1;

  while ((match = regex.exec(area)) !== null) {
    if (contiguos && fimAnterior >= 0 && match.index - fimAnterior > 1500) break;
    fimAnterior = match.index + match[0].length;
    const texto = limparTexto(match[1]);

    // Corrigido em 2026-09-18 (P0 — Missão Mestre Contínua): páginas sem
    // <article> (ex.: agencia.petrobras.com.br, template Liferay) caem no
    // fallback "area = html inteiro" acima, que às vezes engole um <p>
    // cujo conteúdo bruto inclui um bloco de <script> mal fechado (um
    // "</script>" dentro de uma string JS interrompe o regex não-guloso
    // de limparTexto antes da hora) — o resultado é código de menu/busca
    // do site (querySelector, addEventListener, fragmentElement...)
    // publicado como se fosse o corpo da matéria. Reproduzido ao vivo:
    // https://ownews.com.br/noticia?id=432fc026-... (Petrobras, 31KB de
    // JS como "texto"). texto.length<=1400 e o filtro de ruído de
    // código/menu (reaproveitado do pipeline do Telegram, que já tinha
    // essa proteção — só o corpo salvo no banco não tinha) barram os dois
    // sintomas: bloco anormalmente longo E bloco com cara de código.
    if (
      texto &&
      texto.length >= 60 &&
      texto.length <= (contiguos ? 6000 : 1400) &&
      !/cookie|privacidade|compartilhe|assine|newsletter/i.test(texto) &&
      !pareceRuidoDeCodigoOuMenuTelegram(texto)
    ) {
      paragrafos.push(texto);
    }

    // Era "8 parágrafos" (03/11): artigo longo (Offshore Energy, 11 min) perdia a parte que listava
    // as "seis práticas" anunciadas no início — o redator completou a lista sozinho. Agora o limite é
    // de texto (o redator vê 5.000 caracteres e é avisado quando a fonte continua).
    if (paragrafos.length >= 40 || paragrafos.reduce((n, p) => n + p.length, 0) >= 12000) break;
  }

  return paragrafos.join('\n\n');
}

/* Entidades HTML numa URL vinda de atributo (src/content). Diferente de
   decodeHtmlEntities (texto), nunca troca entidade por espaço. */
function decodificarEntidadesUrl(u) {
  let r = String(u || '');
  for (let i = 0; i < 3 && /&amp;/i.test(r); i++) r = r.replace(/&amp;/gi, '&');
  return r.replace(/&#0*39;|&#x0*27;|&apos;/gi, "'").replace(/&quot;|&#0*34;|&#x0*22;/gi, '"');
}

/* A versão GRANDE da mesma foto (04/11/2026): o WordPress põe no src a miniatura ("-300x200.jpg",
   PetroNotícias) e as versões maiores no srcset da mesma <img>. Antes, 57 de 60 matérias do
   PetroNotícias em 30 dias ficavam com a miniatura de 300 px (abaixo do mínimo) → capa genérica.
   Escolhe a maior largura até 1600 px do srcset da tag que contém a imagem escolhida — nunca outra foto. */
function maiorVersaoImagem(html, url, urlPagina) {
  try {
    const nome = new URL(url).pathname.split('/').pop().replace(/-\d+x\d+(?=\.\w+$)/, '');
    const base = nome.replace(/\.\w+$/, '');
    if (base.length < 4) return url;
    for (const tag of String(html).match(/<img\b[^>]*>/gi) || []) {
      if (!tag.includes(base)) continue;
      const ss = /\b(?:data-)?srcset=["']([^"']+)["']/i.exec(tag);
      if (!ss) continue;
      let melhor = null, wMax = 0;
      for (const parte of ss[1].split(',')) {
        const [u, d] = parte.trim().split(/\s+/);
        const w = parseInt(d, 10);
        if (!u || !/w$/.test(d || '') || !(w > wMax) || w > 1600) continue;
        const abs = new URL(decodificarEntidadesUrl(u), urlPagina).href;
        // Só versões da MESMA imagem (mesmo nome-base): nunca troca a foto.
        if (!new URL(abs).pathname.split('/').pop().replace(/-\d+x\d+(?=\.\w+$)/, '').startsWith(base)) continue;
        melhor = abs; wMax = w;
      }
      if (melhor) return melhor;
    }
  } catch { /* fica com a original */ }
  return url;
}
function extrairImagemPrincipal(html, urlPagina) {
  const candidatas = [];

  // Imagens declaradas nos metadados da matéria
  const ogImage = meta(html, "og:image");
  const twitterImage = meta(html, "twitter:image");

  if (ogImage) candidatas.push(ogImage);
  if (twitterImage) candidatas.push(twitterImage);

  // Procura imagens dentro do conteúdo principal
  const article = html.match(/<article[^>]*>([\s\S]*?)<\/article>/i);
  const area = article && article[1] ? article[1] : html;

  // Corrigido em 2026-09-19 (P1 — imagem errada, não só repetida): páginas
  // sem <article> (ex.: petronoticias.com.br, mesmo template Liferay/WP do
  // problema de conteúdo) caem no fallback "area = html inteiro" acima, que
  // começa com o cabeçalho do SITE — <img class="title" src=".../pn-topo-
  // 060417.jpg"> nesse caso — antes de chegar na foto REAL da matéria mais
  // abaixo (ex.: ".../Camorim-ROG2026-300x208.jpg", com classe "wp-image-
  // NNNNNN", o marcador padrão do WordPress pra imagem inserida no corpo do
  // post). Sem <article>, ogImage/twitterImage também costumam faltar (essa
  // página não tinha nenhum dos dois). Resultado ao vivo antes da correção:
  // 7 matérias diferentes do PetroNotícias com a MESMA foto de cabeçalho.
  // Correção: quando não há <article>, procura primeiro por <img
  // class="...wp-image-...">, um sinal forte de "isso é uma foto inserida
  // no post", ANTES de cair no primeiro <img> genérico da página inteira.
  if (!article) {
    const regexWpImage = /<img[^>]+class=["'][^"']*\bwp-image-\d+\b[^"']*["'][^>]*src=["']([^"']+)["'][^>]*>/gi;
    let matchWp;
    while ((matchWp = regexWpImage.exec(area)) !== null) {
      candidatas.push(matchWp[1]);
    }
    // class pode vir DEPOIS de src na mesma tag — mesma checagem, ordem trocada
    const regexWpImageAlt = /<img[^>]+src=["']([^"']+)["'][^>]+class=["'][^"']*\bwp-image-\d+\b[^"']*["'][^>]*>/gi;
    while ((matchWp = regexWpImageAlt.exec(area)) !== null) {
      candidatas.push(matchWp[1]);
    }
  }

  // src normal
  const regexSrc = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
  let match;

  while ((match = regexSrc.exec(area)) !== null) {
    candidatas.push(match[1]);
  }

  // lazy loading: data-src
  const regexDataSrc = /<img[^>]+data-src=["']([^"']+)["'][^>]*>/gi;

  while ((match = regexDataSrc.exec(area)) !== null) {
    candidatas.push(match[1]);
  }

  // Gov.br / Plone frequentemente usa srcset
  const regexSrcset = /<img[^>]+srcset=["']([^"']+)["'][^>]*>/gi;

  while ((match = regexSrcset.exec(area)) !== null) {
    const primeira = match[1].split(",")[0].trim().split(/\s+/)[0];
    if (primeira) candidatas.push(primeira);
  }

  // Remove duplicadas
  const unicas = [...new Set(candidatas)];

  for (const candidata of unicas) {
    try {
      // Atributo HTML ainda escapado (offshore-energy.biz: "_next/image?url=…
      // &amp;w=3840") virava URL inválida (HTTP 400) gravada no banco —
      // achado na auditoria de 2026-10-18. Decodifica antes de absolutizar
      // (repete enquanto houver "&amp;": há páginas com "&amp;amp;").
      const absoluta = new URL(decodificarEntidadesUrl(candidata), urlPagina).href;

      // Rejeita imagens que claramente não são foto da notícia
      // 04/11: "leilao_gas_..._sem_logo.png" (PPSA) e "banner-portal-1.png" guardado na PRÓPRIA pasta
      // da notícia (gov.br/Plone, MME) são a imagem do release — o filtro por palavra os descartava.
      const daPropriaNoticia = (() => { try { const pg = new URL(urlPagina); const im = new URL(absoluta); return im.hostname === pg.hostname && pg.pathname.length > 20 && im.pathname.startsWith(pg.pathname.replace(/\/$/, '') + '/'); } catch { return false; } })();
      const nomeFiltrado = absoluta.replace(/sem[_-]?logo/gi, '');
      if (
        /logo|brasao|brasão|favicon|icone|icon|avatar|assinatura|sprite|placeholder|publicidade|patrocinad|anuncio|anúncio|megabanner|_layouts\//i.test(nomeFiltrado) ||
        (!daPropriaNoticia && /banner/i.test(nomeFiltrado))
      ) {
        continue;
      }

      // Corrigido em 2026-09-19 (Transocean, Source Registry): a URL de
      // "imagem" do RSS da GlobeNewswire (globenewswire.com/newsroom/ti?
      // nf=...) é um endpoint de tracking/redirect, não um arquivo de
      // imagem — passava pelo aceite abaixo só porque "newsroom" contém a
      // substring "news". Confirmado ao vivo: a requisição trava/derruba a
      // conexão (HTTP/2 INTERNAL_ERROR) em vez de servir uma imagem real —
      // "nunca foto errada" também cobre "nunca foto que talvez nem exista".
      if (/globenewswire\.com\/newsroom\/ti\?/i.test(absoluta)) {
        continue;
      }

      // Achado ao vivo em 2026-09-19 (backfill de imagens): a GlobeNewswire
      // também serve o LOGO genérico da empresa (não uma foto da matéria)
      // em ml.globenewswire.com/media/.../tiny/<Nome-Da-Empresa>.png — o
      // padrão "/tiny/" é a miniatura automática do logotipo que toda
      // release da plataforma carrega, nunca uma imagem editorial real.
      if (/globenewswire\.com\/media\/.*\/tiny\//i.test(absoluta)) {
        continue;
      }

      // Aceita formatos e caminhos comuns de imagens editoriais
      if (
        /\.(jpg|jpeg|png|webp)(\?|$)/i.test(absoluta) ||
        /@@images|image|imagem|foto|noticia|news|uploads/i.test(absoluta)
      ) {
        return maiorVersaoImagem(html, absoluta, urlPagina);
      }
    } catch {
      continue;
    }
  }

  return null;
}

/* Nível 2 da hierarquia de imagem: lê os blocos JSON-LD (schema.org) que a
   própria página expõe. Resolve casos como as páginas "VÍDEO -" da Petrobras,
   que não têm <img> normal (Nível 1), só um bloco ImageObject solto (com
   caption/description reais) e/ou o campo "image" do NewsArticle/Article. */
function extrairImagemJsonLd(html, urlPagina) {
  const blocos = [];
  const regexScript =
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;

  let match;
  while ((match = regexScript.exec(html)) !== null) {
    let dados;
    try {
      dados = JSON.parse(match[1]);
    } catch {
      continue;
    }
    if (Array.isArray(dados)) {
      for (const item of dados) {
        if (item && typeof item === "object") blocos.push(item);
      }
    } else if (dados && typeof dados === "object") {
      blocos.push(dados);
    }
  }

  const paraAbsoluta = (u) => {
    if (!u || typeof u !== "string") return null;
    try {
      return new URL(u, urlPagina).href;
    } catch {
      return null;
    }
  };

  const imagemValida = (absoluta) => {
    if (!absoluta) return false;
    if (
      /logo|brasao|brasão|favicon|icone|icon|avatar|banner|assinatura|sprite|placeholder|publicidade|patrocinad|anuncio|anúncio|megabanner|_layouts\//i.test(
        absoluta
      )
    ) {
      return false;
    }
    return true;
  };

  // 1) Bloco ImageObject solto — costuma trazer a foto em melhor resolução
  //    e uma legenda (caption/description) real, escrita pela própria fonte.
  const imageObject = blocos.find(
    (b) => b["@type"] === "ImageObject" && (b.url || b.contentUrl)
  );

  if (imageObject) {
    const absoluta = paraAbsoluta(imageObject.url || imageObject.contentUrl);
    if (imagemValida(absoluta)) {
      const legenda = limparTexto(imageObject.caption || imageObject.description || "");
      return { url: absoluta, caption: legenda || null };
    }
  }

  // 2) Campo "image" do próprio Article/NewsArticle/BlogPosting.
  const artigo = blocos.find((b) =>
    ["Article", "NewsArticle", "BlogPosting"].includes(b["@type"])
  );

  if (artigo && artigo.image) {
    let img = artigo.image;
    if (Array.isArray(img)) img = img[0];
    const bruta = typeof img === "string" ? img : img && img.url;
    const absoluta = paraAbsoluta(bruta);
    if (imagemValida(absoluta)) {
      return { url: absoluta, caption: null };
    }
  }

  return null;
}

function criarSlug(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

function extrairData(html) {
  // A primeira data solta no HTML costuma ser de agenda, rodapé ou artigo
  // relacionado. Usar somente metadados editoriais explícitos da matéria.
  const candidatos = [
    meta(html, "article:published_time"),
    meta(html, "datePublished"),
    (html.match(/"datePublished"\s*:\s*"([^"\\]+)"/i) || [])[1],
    (html.match(/<time[^>]+(?:class=["'][^"']*(?:entry-date|published)[^"']*["'][^>]*|)datetime=["']([^"']+)["']/i) || [])[1]
  ];
  // Gov.br/Plone: rótulo e valor ficam em spans separados.
  const plone = html.match(/Publicado em<\/span>[\s\S]{0,400}?<span[^>]*class=["']value["'][^>]*>\s*(\d{2}\/\d{2}\/\d{4})\s+(\d{2})[h:](\d{2})/i);
  const texto = html.match(/Publicado em\s*(\d{2}\/\d{2}\/\d{4})\s*(?:às\s*)?(\d{2})[h:](\d{2})/i);
  for (const encontrado of [plone, texto]) {
    if (encontrado) {
      const [, data, hora, minuto] = encontrado;
      const [dia, mes, ano] = data.split("/");
      candidatos.push(`${ano}-${mes}-${dia}T${hora}:${minuto}:00-03:00`);
    }
  }
  for (const valor of candidatos) {
    if (!valor) continue;
    const instante = new Date(valor).getTime();
    if (Number.isFinite(instante) && instante > Date.UTC(2000, 0, 1) && instante <= Date.now() + 24 * 3600000) {
      return new Date(instante).toISOString();
    }
  }
  return null;
}

/* =========================
   FILTRO EDITORIAL OWNEWS
========================= */

/* Ampliado em 2026-09-15: a auditoria de frescor da Home encontrou conteúdo
   oficial legítimo (ex.: boletim da ANP "Levantamento de Preços de
   Combustíveis") sendo descartado por esta função, porque o vocabulário
   original só cobria upstream/offshore — nenhuma palavra de combustível,
   preço, porto ou transição energética. Isso reduzia artificialmente o
   volume de matérias que o OWNews conseguia publicar por dia, mesmo com
   fontes saudáveis. Backup do estado anterior em
   _backup_antes_expansao_editorial/worker.js. */
const PALAVRAS_NUCLEO_OFFSHORE = [
  // upstream / exploração e produção
  "petróleo",
  "petroleo",
  "petrolífera",
  "petrolifera",
  "óleo e gás",
  "oleo e gas",
  "gás natural",
  "gas natural",
  "hidrocarbonetos",
  "exploração",
  "exploracao",
  "bloco",
  "bacia",
  "offshore",
  "pré-sal",
  "pre-sal",
  "campo",
  "poço",
  "poco",
  "sísmica",
  "sismica",
  "reservas provadas",
  // formas ancoradas de "produção" (evita falso-positivo com refino/
  // downstream, ex.: "produção de derivados", "produção de diesel")
  "produção de petróleo",
  "producao de petroleo",
  "produção de gás",
  "producao de gas",
  "produção offshore",
  "producao offshore",
  "fase de produção",
  "fase de producao",
  // ativos e operação offshore
  "plataforma",
  "navio-plataforma",
  "fpso",
  "uep",
  "unidade estacionária de produção",
  "unidade estacionaria de producao",
  "sonda",
  "perfuração",
  "perfuracao",
  "descomissionamento",
  "margem equatorial",
  "búzios",
  "buzios",
  "mero",
  "tupi",
  "metano",
  "segurança operacional",
  "aguas profundas",
  "águas profundas",
  "águas ultra profundas",
  "aguas ultra profundas",
  // Adicionado em 2026-09-19 (caso Starnav Elektra — Missão Contínua):
  // causa raiz confirmada e reproduzida: "Primeiro navio afretado pela
  // Petrobras entregue no Programa Mar Aberto é batizado no Rio de
  // Janeiro" tinha ZERO palavras de qualquer lista existente (só batia
  // "petrobras" em CONTEXTO_ENERGIA_OBRIGATORIO, que sozinho não basta).
  // O filtro cobria bem petróleo/geologia/regulação, mas não tinha
  // NENHUM vocabulário de embarcação/apoio marítimo — o tipo de notícia
  // (afretamento de PSV, construção naval, chegada de unidade) é
  // exatamente o que a missão descreve como alta relevância pro público
  // OWNews. Termos específicos o bastante do setor pra entrar aqui sem
  // ambiguidade (não aparecem em notícia de navio de cruzeiro/turismo/
  // carga genérica): tipos de embarcação de apoio + operação offshore.
  "psv",
  "ahts",
  "osv",
  "fso",
  "drillship",
  "semissubmersível",
  "semissubmersivel",
  "jack-up",
  "jack up",
  "subsea",
  "apoio marítimo",
  "apoio maritimo",
  "afretamento",
  "afretado",
  "afretada",
  "programa mar aberto",
  // regulação / negócio do setor
  "royalties",
  "participação especial",
  "participacao especial",
  "gasoduto"
];

/* Empresas do setor offshore/O&G (auditoria do funil, 2026-09-27):
   falso-negativo REAL confirmado medindo os feeds ao vivo contra o
   filtro — nas últimas 48h, matérias legítimas do setor foram rejeitadas
   só porque NENHUM nome de empresa existia no vocabulário:
   - "Independentes ajudam a ampliar cadeia de fornecedores no Brasil,
     diz diretor da Prio" (Eixos — operadora offshore brasileira);
   - "Falta de mão de obra é desafio para indústria de navegação, diz
     OceanPact" (Eixos — apoio marítimo offshore);
   - "Joaquín Caballero será o novo CEO da Ecopetrol" (PetroNotícias —
     operadora estatal do setor).
   Nome de empresa do setor é marcador inequívoco de relevância (não
   aparece em notícia genérica). Lista curada: só nomes que não colidem
   com palavra comum em português via borda de palavra (ex.: "prio" NÃO
   casa dentro de "próprio" porque "ó" conta como letra na borda; "bp" e
   "eni" ficaram FORA por risco de ambiguidade; "3R" fora — virou Brava).
   Passa incondicionalmente, mesmo caminho do núcleo offshore. */
const EMPRESAS_SETOR_OFFSHORE = [
  // operadoras Brasil
  "prio", "petrorio", "brava energia", "enauta", "petroreconcavo",
  "petrorecôncavo", "seacrest", "karoon", "origem energia",
  // apoio marítimo / serviços offshore Brasil
  "ocyan", "oceanpact", "foresea", "starnav", "wilson sons",
  // majors / internacionais
  "ecopetrol", "equinor", "exxonmobil", "exxon", "chevron",
  "totalenergies", "shell", "galp",
  // FPSO / drilling / subsea / serviços
  "modec", "yinson", "sbm offshore", "saipem", "subsea7", "technipfmc",
  "transocean", "seadrill", "valaris", "halliburton", "schlumberger",
  "baker hughes", "weatherford", "solstad"
];

// Termos regulatórios genéricos demais para valerem sozinhos e SEM
// exigir contexto — "concessão"/"leilão"/"licitação" são vocabulário comum
// a QUALQUER concessão pública (portuária, rodoviária, hídrica...), não
// exclusivos de petróleo/energia. Corrigido em 2026-09-17: estavam em
// PALAVRAS_NUCLEO_OFFSHORE e por isso venciam a exclusão de ruído
// institucional (ver PALAVRAS_EXCLUSAO_RUIDO_INSTITUCIONAL) mesmo em
// notícias puramente portuárias/administrativas. Agora só contam via
// PALAVRAS_CADEIA_ENERGIA (checada DEPOIS da exclusão) — continuam
// aceitando "leilão de blocos exploratórios" (que também bate em "bloco",
// termo forte, e por isso já é aceito antes de chegar aqui de qualquer
// forma) sem aceitar "consulta pública sobre concessão portuária" sozinha.
const PALAVRAS_REGULATORIAS_GENERICAS = [
  "licitação", "licitacao", "leilão", "leilao",
  "oferta permanente", "concessão", "concessao"
];

// Combustíveis, mercado internacional, logística e transição energética —
// toda a cadeia do setor, não só exploração/produção. Cada termo foi
// escolhido por aparecer de fato em manchetes oficiais (ANP, MME, EPE),
// não por suposição.
const PALAVRAS_CADEIA_ENERGIA = [
  // gás (auditoria de funil 2026-09-27): "gás natural" já está em
  // PALAVRAS_NUCLEO_OFFSHORE como termo composto, mas a imprensa
  // especializada (Eixos, PetroNotícias) frequentemente escreve só "gás"
  // em manchetes de política regulatória — "decreto do gás", "mercado de
  // gás", "fornecimento de gás". Falso-negativo confirmado ao vivo:
  // "Brasil precisa de fornecimento flexível de gás, diz CEO da GBS
  // Storage" e "Fazenda pressiona para que Lula assine decreto do Redata
  // sem gás" (pauta de política regulatória do setor de gás natural BR)
  // eram rejeitadas por nenhum termo da lista bater. Borda de palavra
  // garante que "gaseificação"/"desagasificação" não caiam aqui.
  "gás",
  "gas",
  // combustíveis / downstream
  "combustível",
  "combustivel",
  "combustíveis",
  "combustiveis",
  "gasolina",
  "diesel",
  "etanol",
  "glp",
  "qav",
  "querosene de aviação",
  "querosene de aviacao",
  "biocombustível",
  "biocombustivel",
  "biocombustíveis",
  "biocombustiveis",
  "biodiesel",
  "saf",
  "refino",
  "refinaria",
  "refinarias",
  "distribuição de combustíveis",
  "distribuicao de combustiveis",
  "posto de combustível",
  "postos de combustível",
  "posto de combustivel",
  "postos de combustiveis",
  "abastecimento",
  // preço / mercado internacional
  "brent",
  "wti",
  "preço do petróleo",
  "preco do petroleo",
  "preço dos combustíveis",
  "preco dos combustiveis",
  "preço de combustíveis",
  "preco de combustiveis",
  "opep",
  "opep+",
  // logística / portos
  "porto",
  "portos",
  "cabotagem",
  "terminal portuário",
  "terminal portuario",
  "transporte marítimo",
  "transporte maritimo",
  "navegação de apoio",
  "navegacao de apoio",
  // transição energética
  "eólica offshore",
  "eolica offshore",
  "parque eólico marítimo",
  "parque eolico maritimo",
  "captura de carbono",
  "armazenamento de carbono",
  "ccs",
  "hidrogênio",
  "hidrogenio",
  "transição energética",
  "transicao energetica",
  "matriz energética",
  "matriz energetica",
  // Códigos oficiais de mistura de etanol na gasolina (ANP/CNPE) — a
  // manchete costuma citar só o código ("E27", "E32"), sem escrever
  // "etanol"/"combustível" por extenso. Falso-negativo real encontrado em
  // auditoria de frescor 2026-09-17 (MME rejeitou "Resolução que institui
  // o E32 é publicada e nova mistura passa a valer neste sábado" — matéria
  // legítima sobre combustíveis, sem nenhum termo já coberto acima).
  "e22", "e25", "e27", "e30", "e32",
  // biometano — achado ao vivo em 2026-09-19: "ANP publica Informes
  // Técnicos que permitem início da certificação de produtores e
  // importadores de biometano" não batia em nenhum termo existente.
  "biometano"
];

// Subconjunto de PALAVRAS_CADEIA_ENERGIA que é inequivocamente sobre
// petróleo/combustíveis/energia (nunca aparece em nota administrativa
// genérica de porto/logística). Usado para permitir que conteúdo real de
// combustíveis vença a exclusão de ruído institucional (ver
// PALAVRAS_EXCLUSAO_RUIDO_INSTITUCIONAL) — deliberadamente SEM os termos
// de porto/logística ("porto", "cabotagem", "terminal portuário" etc.),
// porque esses são exatamente o padrão de ruído que a exclusão institucional
// foi criada pra bloquear (ver auditoria ANTAQ 2026-09-17: "audiência
// pública sobre concessão portuária" não pode virar relevante só por citar
// "porto"). Achado ao vivo em 2026-09-19: "ANP realizará consulta e
// audiência públicas sobre novas exigências... para agentes do setor de
// combustíveis" era reprovada pela exclusão institucional ANTES de chegar
// no check de cadeia de energia — falso-negativo real, notícia legítima da
// própria ANP sobre combustíveis.
const PALAVRAS_CADEIA_ENERGIA_FORTE = PALAVRAS_CADEIA_ENERGIA.filter(
  (p) => !["porto", "portos", "cabotagem", "terminal portuário", "terminal portuario",
           "transporte marítimo", "transporte maritimo", "navegação de apoio",
           "navegacao de apoio"].includes(p)
);

// Termos amplos demais para valerem sozinhos (senão o OWNews vira portal
// geral de greves/carros/geopolítica) — só contam quando aparecem junto de
// um termo de contexto de petróleo/energia/offshore no MESMO título.
const GATILHOS_AMPLOS_COM_CONTEXTO = [
  "greve",
  "carro elétrico",
  "carro eletrico",
  "veículo elétrico",
  "veiculo eletrico",
  "eletrificação da frota",
  "eletrificacao da frota",
  "sanção",
  "sancao",
  "sanções",
  "sancoes",
  "estreito de ormuz",
  // Adicionado em 2026-09-19 (caso Starnav Elektra): vocabulário marítimo
  // GENÉRICO demais pra entrar em PALAVRAS_NUCLEO_OFFSHORE sem contexto
  // (uma notícia de "navio"/"tripulação" pode ser sobre cruzeiro, carga,
  // turismo — nada a ver com offshore). Aqui exige TAMBÉM um gatilho de
  // CONTEXTO_ENERGIA_OBRIGATORIO (petrobras, offshore, petroleiro etc.)
  // pra passar — mesmo padrão já usado por "greve" acima.
  "navio",
  "embarcação",
  "embarcacao",
  "tripulação",
  "tripulacao",
  "comandante",
  "estaleiro",
  "construção naval",
  "construcao naval",
  "rov"
];
const CONTEXTO_ENERGIA_OBRIGATORIO = [
  "petróleo", "petroleo", "petrobras", "refinaria", "refinarias",
  "gás natural", "gas natural", "combustível", "combustivel",
  "combustíveis", "combustiveis", "abastecimento", "porto", "portos",
  "opep", "brent", "wti", "caminhoneiro", "caminhoneiros",
  "petroleiro", "petroleiros", "offshore", "óleo e gás", "oleo e gas"
];

// Adicionado em 2026-09-17 (auditoria do pipeline P0): "porto"/"portos" em
// PALAVRAS_CADEIA_ENERGIA deixa passar qualquer nota de rito administrativo
// portuário (audiência pública, consulta pública, agenda de eventos) só
// por citar a palavra "porto" — sem nenhuma substância de petróleo/energia.
// Confirmado contra produção: 10 notícias da ANTAQ sobre audiência/consulta
// pública de concessão portuária foram aceitas dessa forma. Esta lista
// bloqueia esse padrão específico de ruído institucional, em qualquer
// fonte — não inventa relevância nem restringe conteúdo substantivo (uma
// matéria real sobre "consulta pública" que TAMBÉM cite petróleo/GNL/etc.
// já teria sido aceita por PALAVRAS_NUCLEO_OFFSHORE/CADEIA_ENERGIA antes
// de chegar aqui, então não há perda).
const PALAVRAS_EXCLUSAO_RUIDO_INSTITUCIONAL = [
  "audiência pública", "audiencia publica",
  "consulta pública", "consulta publica",
  "reunião participativa", "reuniao participativa",
  "ciclo de reuniões", "ciclo de reunioes",
  "cooperaportos",
  "inscrições para participação", "inscricoes para participacao"
];

// Corrigido em 2026-09-18 (Missão Mestre — auditoria após ativar
// PetroNotícias): palavra curta ("saf", sigla de Sustainable Aviation
// Fuel) casava por substring dentro de "deSAFiar", aprovando uma matéria
// de geopolítica/Irã sem NENHUM termo real de petróleo/energia — puro
// falso-positivo de .includes() sem borda de palavra.
// Corrigido em 2026-09-19 (achado ao vivo — falso positivo real em
// produção): o corte "só palavras de até 4 letras exigem borda" era
// insuficiente. "porto" (5 letras, em PALAVRAS_CADEIA_ENERGIA) casava por
// substring simples dentro de "aeroporto", aprovando uma matéria 100%
// geopolítica (ataque a aeroporto na Arábia Saudita) sem nenhum termo real
// de petróleo/energia — mesma classe de bug do "saf", só que num
// comprimento que escapava do corte anterior. "porto" também apareceria
// como substring de "transporte"/"exportação"/"suporte" sem essa borda.
// Correção estrutural: TODA palavra da lista agora exige borda de palavra,
// não só as curtas — elimina essa classe inteira de falso-positivo por
// substring, sem exceção por tamanho.
//
// "s?" antes da borda direita: regressão real encontrada na varredura pós-
// -fix — sem isso, "bloco" (singular) deixava de bater em "blocos"
// (plural), rejeitando "Petrobras inicia negociação para blocos
// exploratórios em Gana" (matéria real, já publicada). O include() antigo
// pegava plural por acidente (substring), a borda estrita quebrou isso.
// Plural em português/inglês nesses termos de setor é sempre "+s" simples
// (blocos, bacias, sondas, fpsos, psvs...), nunca irregular.
function bateComBordaDePalavraColeta(t, palavra) {
  const re = new RegExp("(^|[^a-zA-Zà-ú0-9])" + palavra.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "s?([^a-zA-Zà-ú0-9]|$)", "i");
  return re.test(t);
}

// "plataforma" é homógrafo real — bate tanto em "plataforma de petróleo"
// quanto em "plataforma de dados/streaming/investimento" etc. Achado ao
// vivo em 2026-09-19 (Agência Brasil): "Plataforma reúne 228 indicadores
// para comparar estados brasileiros" foi aceita e publicada por engano,
// zero relação com offshore. Corrigido com uma lista curta de colocações
// conhecidas de "plataforma" NÃO-offshore — só desconta ESSE match
// específico; qualquer outro termo do núcleo (fpso, bacia, poço etc.) no
// mesmo título continua valendo normalmente.
const PALAVRAS_PLATAFORMA_NAO_OFFSHORE = [
  "plataforma de dados", "plataforma digital", "plataforma online",
  "plataforma de streaming", "plataforma de investimento", "plataforma de vídeo",
  "plataforma de video", "plataforma de conteúdo", "plataforma de conteudo",
  "plataforma de e-commerce", "plataforma de vendas", "plataforma de indicadores",
  "plataforma reúne", "plataforma reune", "plataforma de ensino",
  "plataforma educacional", "plataforma de pagamento", "plataforma de pagamentos",
  "plataforma eleitoral", "plataforma política", "plataforma politica",
  // Achado ao vivo em 2026-09-19 (mesmo dia do caso "indicadores"): "A
  // plataforma de empregos da Firjan reúne centenas de oportunidades..."
  // — vagas genéricas de indústria (eletricista, operador de empilhadeira),
  // zero relação com offshore, aceita só pelo homógrafo "plataforma".
  "plataforma de empregos", "plataforma de vagas", "plataforma de carreira",
  "plataforma de recrutamento", "plataforma de estágio", "plataforma de estagio"
];

function noticiaRelevante(titulo) {
  const t = titulo.toLowerCase();

  // Núcleo offshore forte (bloco, bacia, sonda, fpso, petróleo etc.) sempre
  // vence a exclusão de ruído — uma audiência pública sobre leilão de
  // blocos exploratórios é conteúdo real, mesmo citando "audiência
  // pública" (bate em "bloco" aqui antes de chegar na exclusão).
  const nucleoBatido = PALAVRAS_NUCLEO_OFFSHORE.filter(p => bateComBordaDePalavraColeta(t, p));
  const nucleoValido = nucleoBatido.some((p) => {
    if (p !== "plataforma") return true;
    return !PALAVRAS_PLATAFORMA_NAO_OFFSHORE.some((ruido) => t.includes(ruido));
  });
  if (nucleoValido) return true;

  // Empresa do setor no título = relevante (auditoria 2026-09-27, ver
  // EMPRESAS_SETOR_OFFSHORE) — mesmo peso do núcleo offshore.
  if (EMPRESAS_SETOR_OFFSHORE.some(p => bateComBordaDePalavraColeta(t, p))) return true;

  // Petrobras + E&P/operação (03/11/2026): "Produção própria de O&G da Petrobras cresceu 11,7%"
  // e "transbordo para Petrobras" eram descartadas por não citarem "petróleo"/"plataforma".
  // Petrobras sozinha continua não bastando (preço de combustível segue a regra da cadeia).
  if (/\bpetrobr[aá]s\b/.test(t) && /\b(produ[cç][aã]o|produz\w*|o&g|[óo]leo|campos?|po[cç]os?|pr[ée]-sal|transbordo|descoberta|explora[cç][aã]o|sondas?|fpsos?|plataformas?|navios?|offshore|bacias?|reservas|margem equatorial)\b/.test(t)) return true;

  if (PALAVRAS_EXCLUSAO_RUIDO_INSTITUCIONAL.some(p => t.includes(p))) {
    // Ruído institucional só reprova de fato quando NÃO há também um termo
    // forte e inequívoco de combustíveis/energia no mesmo título — sem essa
    // ressalva, uma nota real da ANP sobre "agentes do setor de
    // combustíveis" era reprovada só por também citar "audiência pública".
    // Termos de porto/logística ficam de fora do "forte" de propósito (ver
    // comentário de PALAVRAS_CADEIA_ENERGIA_FORTE) — isso preserva a
    // correção original do caso ANTAQ/porto.
    const temTermoForteEnergia = PALAVRAS_CADEIA_ENERGIA_FORTE.some(p => bateComBordaDePalavraColeta(t, p));
    if (!temTermoForteEnergia) return false;
  }

  if (PALAVRAS_CADEIA_ENERGIA.some(p => bateComBordaDePalavraColeta(t, p))) return true;
  if (PALAVRAS_REGULATORIAS_GENERICAS.some(p => bateComBordaDePalavraColeta(t, p))) return true;

  const temGatilhoAmplo = GATILHOS_AMPLOS_COM_CONTEXTO.some(p => bateComBordaDePalavraColeta(t, p));
  const temContextoEnergia = CONTEXTO_ENERGIA_OBRIGATORIO.some(p => bateComBordaDePalavraColeta(t, p));
  return temGatilhoAmplo && temContextoEnergia;
}

/* =========================
   SUPABASE
========================= */

async function noticiaJaExiste(env, originalUrl) {
  const endpoint =
    `${env.SUPABASE_URL}/rest/v1/articles` +
    `?select=id&original_url=eq.${encodeURIComponent(originalUrl)}&limit=1`;

  const resposta = await fetch(endpoint, {
    headers: supabaseHeaders(env)
  });

  if (!resposta.ok) {
    throw new Error(
      `Erro Supabase ao verificar duplicidade: ${resposta.status}`
    );
  }

  const dados = await resposta.json();


  return dados.length > 0;
}

// Verifica quais URLs de um lote já existem no Supabase usando uma única
// consulta PostgREST in.() — substitui N chamadas noticiaJaExiste() por 1.
// Retorna um Set com as URLs que já estão na base.
async function filtrarUrlsExistentes(env, urls) {
  if (!urls || urls.length === 0) return new Set();
  // P0 2026-10-19: a lista precisa ir codificada. Sem isso o PostgREST
  // decodificava "%C3%B3" da URL gravada ("petr%C3%B3leo" virava "petróleo")
  // e nunca casava — matéria antiga da Petrobras voltava como nova a cada
  // ciclo, gastando IA e subrequests (e batendo 409 no hash ao inserir).
  const values = urls.map(u => '"' + String(u).replace(/(["\\])/g, '\\$1') + '"').join(",");
  const endpoint =
    env.SUPABASE_URL + "/rest/v1/articles" +
    "?select=original_url&original_url=in.(" + encodeURIComponent(values) + ")";
  const resposta = await fetch(endpoint, {
    headers: supabaseHeaders(env)
  });
  if (!resposta.ok) {
    throw new Error("Erro Supabase ao verificar duplicatas em lote: " + resposta.status);
  }
  const dados = await resposta.json();
  return new Set(dados.map(r => r.original_url));
}

async function inserirArtigo(env, artigo) {
  const resposta = await fetch(
    `${env.SUPABASE_URL}/rest/v1/articles`,
    {
      method: "POST",

      headers: {
        ...supabaseHeaders(env),
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },

      body: JSON.stringify(artigo)
    }
  );

  if (!resposta.ok) {
    const detalhe = await resposta.text();
    // "message" primeiro: o registro de falha corta em 200 caracteres e "details" (a linha inteira)
    // escondia a coluna culpada (04/11: summary nulo).
    let msg = detalhe;
    try { const j = JSON.parse(detalhe); msg = [j.code, j.message, j.details].filter(Boolean).join(' | '); } catch { /* texto cru */ }
    throw new Error(
      `Erro Supabase ao inserir: ${resposta.status} ${msg}`
    );
  }
}

/* Correção P0 (Missão Mestre Contínua, 2026-09-18) — reprocessa artigos
   já publicados cujo "content" foi corrompido pelo bug de extração sem
   <article> (ver comentário em extrairConteudoMateria): re-baixa a
   página original com a lógica JÁ CORRIGIDA e substitui só o campo
   content (nunca image_url/title/published_at) quando a nova extração é
   válida. Não é operação destrutiva: é correção de dado com a fonte real
   re-consultada — exatamente o "não invente dados" ao contrário (dado
   ruim substituído por dado real re-extraído, nunca por texto inventado).
   Idempotente: rodar de novo em artigos já corrigidos não piora nada
   (mesma extração determinística tende a repetir o mesmo resultado). */
async function reprocessarArtigosCorrompidos(env) {
  validarAmbiente(env);

  const resp = await fetch(
    `${env.SUPABASE_URL}/rest/v1/articles?select=id,original_url,image_credit,content&status=eq.published&order=published_at.desc&limit=300`,
    { headers: supabaseHeaders(env) }
  );
  if (!resp.ok) throw new Error(`Supabase respondeu HTTP ${resp.status}`);
  const artigos = await resp.json();

  const suspeitos = artigos.filter((a) => {
    const c = a.content || "";
    return c.length > 6000 || pareceRuidoDeCodigoOuMenuTelegram(c.slice(0, 2000));
  });

  const resultados = [];
  for (const artigo of suspeitos) {
    try {
      const detalhes = await lerNoticia(artigo.original_url, artigo.image_credit);
      const novoConteudo = detalhes.content;
      if (!novoConteudo || novoConteudo.length < 60 || pareceRuidoDeCodigoOuMenuTelegram(novoConteudo.slice(0, 2000))) {
        resultados.push({
          id: artigo.id,
          status: "sem_conteudo_valido_apos_reextracao",
          tamanho_anterior: (artigo.content || "").length,
          tamanho_novo: novoConteudo ? novoConteudo.length : 0
        });
        continue;
      }

      await atualizarArtigo(env, artigo.original_url, { content: novoConteudo });

      resultados.push({
        id: artigo.id,
        status: "corrigido",
        tamanho_anterior: (artigo.content || "").length,
        tamanho_novo: novoConteudo.length
      });
    } catch (erro) {
      resultados.push({ id: artigo.id, status: "erro", erro: erro.message });
    }
  }

  return { ok: true, avaliados: artigos.length, suspeitos: suspeitos.length, resultados };
}

/* Correção P1 (Missão Contínua — Central Offshore, 2026-09-19) — backfill
   pra matérias JÁ PUBLICADAS antes da correção em
   imagemPareceBannerRepetidoDaFonte(): agrupa artigos publicados por
   (fonte + image_url) e, quando a MESMA imagem aparece em 3+ matérias
   diferentes da mesma fonte, conclui que é banner/template do site (não
   foto real de nenhuma matéria específica) e zera image_url/image_caption
   nas três — nunca deleta o artigo, nunca inventa foto nova, só admite
   "essa não é a foto real" e deixa o fallback contextual (já existente no
   front-end) assumir. Idempotente: uma vez zerado, o grupo não reaparece
   numa segunda execução (não há mais 3+ com a mesma URL não-nula). */
/* corrigirTitulosEmIngles: endpoint de manutenção que detecta artigos
   publicados com título em inglês (fontes EN sem tradução anterior ao
   deploy), traduz com Workers AI e patcha o Supabase. Idempotente —
   artigos já em PT não são tocados. Limite 7 dias / 200 artigos. */
async function corrigirTitulosEmIngles(env) {
  validarAmbiente(env);
  if (!env.AI) return { ok: false, erro: "AI binding ausente" };

  const d7 = new Date(Date.now() - 7 * 86400000).toISOString();
  const resp = await fetch(
    `${env.SUPABASE_URL}/rest/v1/articles?select=id,title,summary,slug,image_credit&status=eq.published&published_at=gte.${d7}&order=published_at.desc&limit=200`,
    { headers: { ...supabaseHeaders(env), "Content-Type": "application/json" } }
  );
  if (!resp.ok) return { ok: false, erro: `Supabase select: ${resp.status}` };

  const artigos = await resp.json();
  const resultado = { total_analisados: artigos.length, corrigidos: 0, ignorados: 0, erros: 0, detalhes: [] };

  for (const a of artigos) {
    // Usa detecção robusta: para fontes conhecidas como EN, qualquer título
    // sem diacrítico PT precisa de tradução (mesmo sem palavras-função EN).
    const ehFonteEN = FONTES_IDIOMA_EN.has(a.image_credit);
    if (!precisaTraduzir(a.title, ehFonteEN)) { resultado.ignorados++; continue; }

    const trad = await traduzirTituloParaPT(env, a.title);
    if (!trad || textoEmIngles(trad)) { resultado.erros++; resultado.detalhes.push({ id: a.id, titulo_original: a.title, status: "falha_traducao" }); continue; }

    const novoSlug = criarSlug(trad);
    const patchBody = { title: trad, slug: novoSlug };

    if (precisaTraduzir(a.summary, ehFonteEN)) {
      const tradRes = await traduzirResumoParaPT(env, a.summary);
      if (tradRes && !textoEmIngles(tradRes)) patchBody.summary = tradRes;
    }

    const patch = await fetch(
      `${env.SUPABASE_URL}/rest/v1/articles?id=eq.${a.id}`,
      {
        method: "PATCH",
        headers: { ...supabaseHeaders(env), "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify(patchBody)
      }
    );
    if (patch.ok) {
      resultado.corrigidos++;
      resultado.detalhes.push({ id: a.id, titulo_original: a.title, titulo_pt: trad, status: "corrigido" });
    } else {
      resultado.erros++;
      resultado.detalhes.push({ id: a.id, titulo_original: a.title, status: `patch_erro_${patch.status}` });
    }
  }

  return { ok: true, ...resultado };
}

/* Backfill P0 (Missão 1.1, 2026-09-28): corrige artigos publicados de
   FONTES_IDIOMA_EN onde o campo `content` está em inglês (sem diacríticos PT).
   Substitui content pelo summary já em PT-BR — não usa AI, apenas copia o
   campo já traduzido. Idempotente: artigos já corrigidos não são tocados
   (summary em PT → content em PT → ausência de diacrítico não dispara). */
async function corrigirBodyEmIngles(env) {
  validarAmbiente(env);

  const d30 = new Date(Date.now() - 30 * 86400000).toISOString();
  const fontes = Array.from(FONTES_IDIOMA_EN).map(f => encodeURIComponent(f)).join(",");
  const resp = await fetch(
    `${env.SUPABASE_URL}/rest/v1/articles?select=id,title,summary,content,image_credit&status=eq.published&image_credit=in.(${fontes})&published_at=gte.${d30}&order=published_at.desc&limit=300`,
    { headers: { ...supabaseHeaders(env), "Content-Type": "application/json" } }
  );
  if (!resp.ok) return { ok: false, erro: `Supabase select: ${resp.status}` };

  const artigos = await resp.json();
  const resultado = { total_analisados: artigos.length, corrigidos: 0, ignorados: 0, erros: 0, detalhes: [] };

  for (const a of artigos) {
    const body = a.content || "";
    // Idioma real (idiomaTexto), não acento: corpo PT sem acento no começo não é mais trocado.
    const ehBodyEN = body.length > 30 && textoEmIngles(body.slice(0, 600));
    if (!ehBodyEN) { resultado.ignorados++; continue; }
    const novoBody = a.summary || "";
    if (!novoBody || novoBody.length < 20 || textoEmIngles(novoBody)) { resultado.ignorados++; continue; }

    const patch = await fetch(
      `${env.SUPABASE_URL}/rest/v1/articles?id=eq.${a.id}`,
      {
        method: "PATCH",
        headers: { ...supabaseHeaders(env), "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ content: novoBody })
      }
    );
    if (patch.ok) {
      resultado.corrigidos++;
      resultado.detalhes.push({ id: a.id, titulo: a.title, fonte: a.image_credit, status: "corrigido" });
    } else {
      resultado.erros++;
      resultado.detalhes.push({ id: a.id, titulo: a.title, status: `patch_erro_${patch.status}` });
    }
  }

  return { ok: true, ...resultado };
}

async function corrigirImagensBannerRepetidas(env) {
  validarAmbiente(env);

  const resp = await fetch(
    `${env.SUPABASE_URL}/rest/v1/articles?select=id,image_url,image_credit&status=eq.published&order=published_at.desc&limit=500`,
    { headers: supabaseHeaders(env) }
  );
  if (!resp.ok) throw new Error(`Supabase respondeu HTTP ${resp.status}`);
  const artigos = await resp.json();

  const grupos = new Map();
  for (const a of artigos) {
    if (!a.image_url || !a.image_credit) continue;
    const chave = `${a.image_credit}|${a.image_url}`;
    if (!grupos.has(chave)) grupos.set(chave, []);
    grupos.get(chave).push(a);
  }

  const resultados = [];
  for (const [chave, itens] of grupos) {
    if (itens.length < 3) continue;
    for (const artigo of itens) {
      try {
        const resposta = await fetch(
          `${env.SUPABASE_URL}/rest/v1/articles?id=eq.${encodeURIComponent(artigo.id)}`,
          {
            method: "PATCH",
            headers: { ...supabaseHeaders(env), "Content-Type": "application/json", Prefer: "return=minimal" },
            body: JSON.stringify({ image_url: null, image_caption: null })
          }
        );
        if (!resposta.ok) {
          resultados.push({ id: artigo.id, chave, status: "erro_http", http_status: resposta.status });
          continue;
        }
        resultados.push({ id: artigo.id, chave, status: "corrigido" });
      } catch (erro) {
        resultados.push({ id: artigo.id, chave, status: "erro", erro: erro.message });
      }
    }
  }

  return {
    ok: true,
    artigos_avaliados: artigos.length,
    grupos_com_imagem_repetida: [...grupos.entries()].filter(([, v]) => v.length >= 3).map(([k, v]) => ({ chave: k, ocorrencias: v.length })),
    resultados
  };
}

/* Correção pontual (2026-09-19, Source Registry — Transocean/SBM Offshore):
   os 20 artigos de teste inseridos via /run-transocean e /run-sbm-offshore
   ANTES da correção do título (sufixo " | Transocean Ltd."/" - SBM
   Offshore") e da imagem (globenewswire.com/newsroom/ti? não é foto real)
   já estavam publicados quando os dois bugs foram corrigidos no código.
   Reaplica a mesma limpeza nos registros já salvos — nunca deleta artigo,
   só corrige título/imagem com a MESMA lógica que passou a valer pra
   coleta nova. Idempotente: rodar de novo em artigo já corrigido não
   muda nada (a regex não encontra mais o sufixo). Endpoint de uso único,
   documentado — não faz parte de nenhum cron. */
async function corrigirFontesInternacionaisTeste(env) {
  validarAmbiente(env);

  const resp = await fetch(
    `${env.SUPABASE_URL}/rest/v1/articles?select=id,title,image_url,image_credit&image_credit=in.(Transocean,%22SBM%20Offshore%22)&status=eq.published`,
    { headers: supabaseHeaders(env) }
  );
  if (!resp.ok) throw new Error(`Supabase respondeu HTTP ${resp.status}`);
  const artigos = await resp.json();

  const resultados = [];
  for (const artigo of artigos) {
    const primeiraPalavraFonte = artigo.image_credit.split(/\s+/)[0];
    const regexSufixo = new RegExp(`\\s*[|\\-–]\\s*[^|\\-–]{0,60}${escapeRegex(primeiraPalavraFonte)}[^|\\-–]{0,20}$`, "i");
    const tituloCorrigido = artigo.title.replace(regexSufixo, "").trim();
    const imagemRuim = artigo.image_url && /globenewswire\.com\/newsroom\/ti\?/i.test(artigo.image_url);

    const mudancas = {};
    if (tituloCorrigido && tituloCorrigido !== artigo.title) mudancas.title = tituloCorrigido;
    if (imagemRuim) { mudancas.image_url = null; mudancas.image_caption = null; }

    if (Object.keys(mudancas).length === 0) {
      resultados.push({ id: artigo.id, status: "ja_correto" });
      continue;
    }

    try {
      const resposta = await fetch(
        `${env.SUPABASE_URL}/rest/v1/articles?id=eq.${encodeURIComponent(artigo.id)}`,
        {
          method: "PATCH",
          headers: { ...supabaseHeaders(env), "Content-Type": "application/json", Prefer: "return=minimal" },
          body: JSON.stringify(mudancas)
        }
      );
      if (!resposta.ok) {
        resultados.push({ id: artigo.id, status: "erro_http", http_status: resposta.status });
        continue;
      }
      resultados.push({ id: artigo.id, status: "corrigido", mudancas: Object.keys(mudancas) });
    } catch (erro) {
      resultados.push({ id: artigo.id, status: "erro", erro: erro.message });
    }
  }

  return { ok: true, avaliados: artigos.length, resultados };
}

/* Ferramenta admin genérica (2026-09-19) — generalizada a partir de uma
   correção pontual real (falso positivo "Plataforma reúne 228
   indicadores...", ver PALAVRAS_PLATAFORMA_NAO_OFFSHORE) e reaproveitada
   pra remover duplicata de evento (ver corrigirDuplicataEvento). Tentativa
   de só mudar `status` falhou: a coluna tem check constraint com valores
   não documentados no código (23514 pra "draft"/"rejeitado_relevancia").
   Deleta só o ID exato passado — nunca em lote, nunca por filtro. Uso:
   engano de publicação (irrelevante) ou duplicata confirmada do mesmo
   evento (nunca pra apagar artigo válido só porque é antigo). */
async function deletarArtigoPorId(env, id) {
  validarAmbiente(env);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return { ok: false, erro: "id não tem formato de UUID válido" };
  }
  const resp = await fetch(
    `${env.SUPABASE_URL}/rest/v1/articles?id=eq.${encodeURIComponent(id)}`,
    {
      method: "DELETE",
      headers: { ...supabaseHeaders(env), Prefer: "return=representation" }
    }
  );
  const texto = await resp.text();
  return { ok: resp.ok, http_status: resp.status, corpo: texto };
}

/* Backfill de imagem (2026-09-19, Missão Contínua — "imagem em 100% dos
   artigos"). Auditoria real: 51 dos 89 artigos publicados não têm
   image_url. Investigação caso a caso (não em lote/suposição) mostrou dois
   grupos bem diferentes:
   1) Fontes sem foto de verdade na origem (ex.: releases institucionais
      da ANP, só com og:image = logo genérico do gov.br) — não há o que
      buscar, o frontend já cobre com fallback ilustrativo por categoria
      (imagemDe() em producao-ownews-git), nunca deve "inventar" imagem.
   2) Extração que falhava numa versão anterior do código e já foi
      corrigida (ex.: PetroNotícias sem <article>, resolvido com o parser
      wp-image-NNNNNN) — matérias coletadas ANTES dessa correção continuam
      com image_url nulo pra sempre, mesmo a foto real existindo na página
      até hoje (confirmado manualmente: "Camorim-ROG2026-300x208.jpg"
      existe e seria encontrada se o artigo fosse coletado agora).
   Este endpoint SÓ ataca o grupo 2: rebusca a página original de cada
   artigo publicado sem imagem, roda a MESMA extrairImagemPrincipal() de
   hoje, e só faz PATCH quando uma imagem real é encontrada — nunca marca
   nem inventa nada pro grupo 1 (fica no fallback ilustrativo, que é o
   comportamento correto e já existente). Rate-limited (só roda um lote
   pequeno por chamada, ver parâmetro `limite`) pra não estourar
   subrequests numa invocação só. */
async function backfillImagensFaltantes(env, limite = 10) {
  validarAmbiente(env);

  const resp = await fetch(
    `${env.SUPABASE_URL}/rest/v1/articles?select=id,original_url,image_credit&status=eq.published&image_url=is.null&order=published_at.desc&limit=${limite}`,
    { headers: supabaseHeaders(env) }
  );
  if (!resp.ok) throw new Error(`Erro Supabase ao listar: ${resp.status}`);
  const artigos = await resp.json();

  const resultados = [];
  for (const artigo of artigos) {
    try {
      const html = await baixarPagina(artigo.original_url);
      const imagemEncontrada = extrairImagemPrincipal(html, artigo.original_url);

      if (!imagemEncontrada) {
        resultados.push({ id: artigo.id, status: "sem_imagem_na_origem" });
        continue;
      }

      const ehBannerRepetido = await imagemPareceBannerRepetidoDaFonte(env, imagemEncontrada, artigo.image_credit);
      if (ehBannerRepetido) {
        resultados.push({ id: artigo.id, status: "descartada_banner_repetido" });
        continue;
      }

      const patchResp = await fetch(
        `${env.SUPABASE_URL}/rest/v1/articles?id=eq.${encodeURIComponent(artigo.id)}`,
        {
          method: "PATCH",
          headers: { ...supabaseHeaders(env), "Content-Type": "application/json", Prefer: "return=minimal" },
          body: JSON.stringify({ image_url: imagemEncontrada })
        }
      );
      if (!patchResp.ok) {
        resultados.push({ id: artigo.id, status: "erro_http", http_status: patchResp.status });
        continue;
      }
      resultados.push({ id: artigo.id, status: "imagem_encontrada", image_url: imagemEncontrada });
    } catch (erro) {
      resultados.push({ id: artigo.id, status: "erro", erro: erro.message });
    }
  }

  return { ok: true, avaliados: artigos.length, resultados };
}

/* Reverso do backfill (2026-09-19): corrige uma image_url ruim já salva
   sem apagar o artigo (que continua válido) — necessário depois de
   encontrar, durante o próprio backfill, padrões de LOGO/ícone genérico
   que o extrator ainda aceitava (ícones de sistema do SharePoint da EPE
   em /_layouts/N/images/ — spcommon.png e depois searchresultui.png, dois
   nomes diferentes do mesmo padrão de path; logo da empresa em
   ml.globenewswire.com/.../tiny/) e já foram corrigidos em
   extrairImagemPrincipal/extrairImagemJsonLd. Nunca em lote — só o ID
   exato passado. */
async function limparImagemPorId(env, id) {
  validarAmbiente(env);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return { ok: false, erro: "id não tem formato de UUID válido" };
  }
  const resp = await fetch(
    `${env.SUPABASE_URL}/rest/v1/articles?id=eq.${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      headers: { ...supabaseHeaders(env), "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ image_url: null, image_caption: null })
    }
  );
  return { ok: resp.ok, http_status: resp.status };
}

async function atualizarArtigo(env, originalUrl, dados) {
  const resposta = await fetch(
    `${env.SUPABASE_URL}/rest/v1/articles?original_url=eq.${encodeURIComponent(originalUrl)}`,
    {
      method: "PATCH",
      headers: {
        ...supabaseHeaders(env),
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },
      body: JSON.stringify(dados)
    }
  );

  if (!resposta.ok) {
    const detalhe = await resposta.text();
    throw new Error(
      `Erro Supabase ao atualizar: ${resposta.status} ${detalhe}`
    );
  }
}

function supabaseHeaders(env) {
  return {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`
  };
}

function validarAmbiente(env) {
  if (!env.SUPABASE_URL) {
    throw new Error("SUPABASE_URL não configurada");
  }

  if (!env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY não configurada");
  }
}

/* =========================
   UTILITÁRIOS
========================= */

// 05/11/2026: fonte oficial instável (EPE: erro isolado no dia, OK no resto) não perde a execução
// por um soluço — UMA nova tentativa, só para erro de rede/timeout, 5xx ou 429 (4xx é definitivo).
// Timeout de 15 s por tentativa: uma página pendurada não segura a invocação inteira.
// Sigla do título da fonte (PLSV, FPSO, CADE) volta em maiúsculas se a tradução/redação a baixou
// ("Plsv de propriedade da DOF…", 05/11/2026). Só troca a MESMA palavra; nunca inventa sigla.
function restaurarSiglas(original, final) {
  let t = String(final || '');
  // Título da fonte todo em maiúsculas (PetroNotícias): não há como saber o que é sigla ("PARA", "DA"
  // voltavam em maiúsculas, 09/11). Nesse caso não restaura nada.
  const palavras = String(original || '').match(/\p{L}{2,}/gu) || [];
  if (palavras.length >= 4 && palavras.filter((w) => w === w.toUpperCase()).length / palavras.length > 0.6) return t;
  for (const sg of new Set(String(original || '').match(/\b[A-Z][A-Z0-9]{1,5}\b/g) || [])) {
    t = t.replace(new RegExp('(^|[^\\p{L}\\d])(' + sg + ')(?=$|[^\\p{L}\\d])', 'giu'), (m, a, w) => w === sg ? m : a + sg);
  }
  return t;
}
async function baixarPagina(url) {
  let ultimoErro = null;
  for (let tentativa = 1; tentativa <= 2; tentativa++) {
    let resposta;
    try {
      resposta = await fetch(url, {
        headers: {
          "User-Agent": "OWNews/1.0 - OffshoreWorks news collector",
          Accept: "text/html,application/xhtml+xml"
        },
        signal: AbortSignal.timeout(15000)
      });
    } catch (e) {
      ultimoErro = new Error(`${url} falhou: ${String(e && e.message || e).slice(0, 80)}`);
      if (tentativa < 2) { await new Promise((r) => setTimeout(r, 800)); continue; }
      throw ultimoErro;
    }
    if (resposta.ok) return resposta.text();
    ultimoErro = new Error(`${url} respondeu HTTP ${resposta.status}`);
    if (tentativa < 2 && (resposta.status >= 500 || resposta.status === 429)) { await new Promise((r) => setTimeout(r, 800)); continue; }
    throw ultimoErro;
  }
  throw ultimoErro;
}

async function sha256(texto) {
  const dados = new TextEncoder().encode(texto);

  const hash =
    await crypto.subtle.digest("SHA-256", dados);

  return [...new Uint8Array(hash)]
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

function adicionarUnico(lista, item) {
  if (!lista.some(x => x.url === item.url)) {
    lista.push(item);
  }
}

function meta(html, propriedade) {
  const p = escapeRegex(propriedade);

  const regex1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${p}["'][^>]+content=["']([^"']*)["'][^>]*>`,
    "i"
  );

  const regex2 = new RegExp(
    `<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${p}["'][^>]*>`,
    "i"
  );

  const match =
    html.match(regex1) ||
    html.match(regex2);

  return match
    ? decodeHtml(match[1])
    : "";
}

function limparTexto(texto) {
  return decodeHtml(
    String(texto || "")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  );
}

// Causa raiz real de um bug relatado em produção (2026-09-24, "Evolução do
// Portal", Etapa 4): 165 artigos publicados com "&ccedil;"/"&atilde;"/
// "&eacute;" etc. literais no corpo em vez de "ç"/"ã"/"é" — afetando
// praticamente todas as fontes (Eixos, ANP, PetroNotícias, Petrobras,
// Transocean, ANTAQ, SBM Offshore, PPSA, Sindipetro NF, MME, Agência
// Brasil, EPE, FUP), não uma fonte isolada. decodeHtml() já tratava
// entidades básicas e numéricas, mas nunca teve mapa pras nomeadas
// acentuadas — exatamente o que essas fontes usam no HTML de origem.
// Artigos já publicados corrigidos no lado do ownews-git (renderização,
// nunca reescreve o banco); aqui é a prevenção pra conteúdo novo não
// nascer com o mesmo defeito.
const MAPA_ENTIDADES_NOMEADAS = {
  ccedil: "ç", Ccedil: "Ç", atilde: "ã", Atilde: "Ã", otilde: "õ", Otilde: "Õ",
  ecirc: "ê", Ecirc: "Ê", ocirc: "ô", Ocirc: "Ô", acirc: "â", Acirc: "Â",
  aacute: "á", Aacute: "Á", eacute: "é", Eacute: "É", iacute: "í", Iacute: "Í",
  oacute: "ó", Oacute: "Ó", uacute: "ú", Uacute: "Ú",
  agrave: "à", Agrave: "À", egrave: "è", ograve: "ò", ugrave: "ù",
  uuml: "ü", Uuml: "Ü", auml: "ä", Auml: "Ä", ouml: "ö", Ouml: "Ö", ntilde: "ñ", Ntilde: "Ñ",
  aring: "å", Aring: "Å", oslash: "ø", Oslash: "Ø", aelig: "æ", AElig: "Æ",
  ordm: "º", ordf: "ª", deg: "°", sup1: "¹", sup2: "²", sup3: "³",
  hellip: "…", mdash: "—", ndash: "–",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”",
  euro: "€", middot: "·", bull: "•"
};

function decodeHtml(texto) {
  return String(texto || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    // Entidades numéricas (ex.: EPE usa &#225; pra "á", &#227; pra "ã" etc.)
    // — ANP/Petrobras/MME não usam esse formato, então isso é puramente
    // aditivo e não muda o comportamento deles.
    .replace(/&#(\d+);/g, (_, cod) => String.fromCharCode(parseInt(cod, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, cod) => String.fromCharCode(parseInt(cod, 16)))
    // Entidades nomeadas acentuadas (Eixos, PetroNotícias e outras fontes
    // usam este formato) — só decodifica nomes conhecidos, nunca marcação
    // estrutural arbitrária.
    .replace(/&([a-zA-Z][a-zA-Z0-9]*);/g, (correspondencia, nome) =>
      Object.prototype.hasOwnProperty.call(MAPA_ENTIDADES_NOMEADAS, nome) ? MAPA_ENTIDADES_NOMEADAS[nome] : correspondencia
    );
}

function escapeRegex(texto) {
  return texto.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
}

// Extraído em 2026-09-19 (achado ao vivo com Sindipetro NF/FUP): a versão
// anterior exigia que TODO o trecho após o separador fosse livre de outro
// separador, o que funcionava pra sufixo simples ("Título | Transocean
// Ltd.") mas falhava pra sufixo composto ("Título | FUP - Federação Única
// dos Petroleiros" ou "Título - SindipetroNF", onde o nome da fonte não é
// necessariamente a última palavra antes do fim da string, ou o sufixo
// tem separador interno).
//
// Corrigido de novo em 2026-09-19 (achado ao vivo com Eixos): buscar o
// PRIMEIRO separador (da esquerda) cuja cauda contém o nome da fonte tem
// um bug real — num título como "O custo dos gasodutos do pré-sal na
// berlinda | eixos", o PRIMEIRO separador é o hífen de "pré-sal" (conteúdo
// genuíno do título), e a cauda dali em diante (até o fim da string)
// TAMBÉM contém "eixos", porque o sufixo de marca real vem mais adiante
// na mesma cauda — cortava "pré-sal na berlinda | eixos" inteiro,
// destruindo o título. Correção: escanear os separadores da DIREITA pra
// ESQUERDA e usar o PRIMEIRO encontrado nessa ordem (ou seja, o mais
// próximo do fim da string) cuja cauda contenha o nome da fonte — sempre
// acha o corte mínimo correto (só o sufixo real), nunca um separador de
// conteúdo genuíno que apareça antes dele.
function limparSufixoFonte(titulo, nomeFonte) {
  const primeiraPalavraFonte = nomeFonte.split(/\s+/)[0];
  if (!primeiraPalavraFonte || primeiraPalavraFonte.length < 3) return titulo;

  const regexPalavraFonte = new RegExp(escapeRegex(primeiraPalavraFonte), "i");
  const regexSeparador = /[|\-–]/g;
  const indices = [];
  let match;
  while ((match = regexSeparador.exec(titulo)) !== null) indices.push(match.index);

  for (let i = indices.length - 1; i >= 0; i--) {
    const idx = indices[i];
    const cauda = titulo.slice(idx + 1);
    if (cauda.length <= 80 && regexPalavraFonte.test(cauda)) {
      return titulo.slice(0, idx).trim();
    }
  }
  return titulo;
}

const _SIGLAS_TITULO = new Set([
  'ANP','GNL','LNG','FPSO','FSO','FSRU','FLNG','EPE','MME','CCS','GLP','LPG',
  'GNV','ROV','AUV','PSV','AHTS','UEP','INB','ANTAQ','IBAMA','PPSA','FUP',
  'EBC','SBM','CEO','CFO','PIB','TCU','AGU','CVM','ONU','IMO','API','EPC',
  'OPEP','OCDE','OIT','OGX','PETROBRAS','COPPE','BNDES','BR','GE','BP',
  'CNPE','ANEEL','ANAC','ANTT','ANVISA','INMETRO','CENPES','BID','FMI',
  'BRICS','PDVSA','YPF','LABH2','ABDIB','ABNT','CADE','CMN','TBN',
  // Adicionadas (2026-10-02, backfill auditoria 3.0):
  'IA','CHC','MODEC','SEBRAE','FIRJAN','VALE','GALP','SEAP','ATVOS',
]);
const _PREPS_TITULO = new Set([
  'de','do','da','dos','das','e','a','o','em','com','por','para','ao','à','às',
  'aos','no','na','nos','nas','se','que','ou','já','até','sobre','entre','sem',
  'após','ante','sob','um','uma','uns','umas',
]);

// Detectado em 2026-10-02 (auditoria editorial 3.0): PetroNotícias publica todos
// os títulos em CAIXA ALTA. Esta função normaliza para title case PT-BR apenas
// quando ≥75% das letras do título são maiúsculas — nunca toca títulos já
// corretamente capitalizados.
function normalizarTituloAllCaps(titulo) {
  if (!titulo) return titulo;
  const letras = titulo.replace(/[^A-Za-zÀ-ÿ]/g, '');
  if (letras.length < 5) return titulo;
  const maiusculas = [...letras].filter(c => c !== c.toLowerCase()).length;
  if (maiusculas / letras.length < 0.75) return titulo;
  return titulo.split(' ').map((palavra, i) => {
    if (!palavra) return palavra;
    if (!/[A-Za-zÀ-ÿ]/.test(palavra)) return palavra;
    const letrasP = palavra.replace(/[^A-Za-zÀ-ÿ]/g, '');
    if (i > 0 && _PREPS_TITULO.has(letrasP.toLowerCase())) return palavra.toLowerCase();
    const contemEspecial = /[0-9&/]/.test(palavra);
    if (letrasP === letrasP.toUpperCase() && (contemEspecial || _SIGLAS_TITULO.has(letrasP))) {
      return palavra;
    }
    return palavra.charAt(0).toUpperCase() + palavra.slice(1).toLowerCase();
  }).join(' ');
}

async function consultarAeroportos(env) {
  if (!env.REDEMET_API_KEY) {
    throw new Error("REDEMET_API_KEY não configurada");
  }

  const listaICAO = OFFVOOS_HUBS.map((h) => h.icao).join(",");
  const url =
    "https://api-redemet.decea.mil.br/aerodromos/status/localidades/" + listaICAO +
    "?api_key=" + encodeURIComponent(env.REDEMET_API_KEY);

  const resposta = await fetch(url);

  if (!resposta.ok) {
    throw new Error("REDEMET respondeu HTTP " + resposta.status);
  }

  const dados = await resposta.json();

const lista = dados?.data || dados?.aeroportos?.data || dados;
const aeroportosComClima = Array.isArray(lista)
  ? lista.map((aeroporto) => {
      const metar = Array.isArray(aeroporto)
        ? (aeroporto.find((item) =>
            typeof item === "string" && (item.includes("METAR") || item.includes("SPECI"))
          ) || "")
        : (
            aeroporto.metar ||
            aeroporto.mens ||
            aeroporto.message ||
            aeroporto.raw_text ||
            ""
          );

      return {
        dados: aeroporto,
        clima: interpretarMetar(metar)
      };
    })
  : lista;

  // OffVoos: sempre servido do CACHE (KV), nunca uma chamada nova por
  // requisição de visitante (item 19/28 da missão) — se o KV não tiver
  // snapshot ainda, ou o coletor de OffVoos nunca rodou, cada aeroporto
  // simplesmente não recebe o campo "offvoos" (nunca um 0 inventado).
  const snapshotOffVoos = await obterSnapshotOffVoosDoKV(env);
  const offVoosPorIcao = {};
  if (snapshotOffVoos && Array.isArray(snapshotOffVoos.aeroportos)) {
    for (const r of snapshotOffVoos.aeroportos) offVoosPorIcao[r.airport] = r;
  }

  const aeroportosComOffVoos = Array.isArray(aeroportosComClima)
    ? aeroportosComClima.map((entrada) => {
        const icao = Array.isArray(entrada.dados) ? entrada.dados[0] : entrada.dados?.icao;
        const registro = icao ? offVoosPorIcao[icao] : null;
        const frescor = classificarFrescorOffVoos(registro);
        if (!registro || frescor === "sem_dados" || frescor === "indisponivel") {
          return { ...entrada, offvoos: null };
        }
        return {
          ...entrada,
          offvoos: {
            total: registro.total,
            concluidos: registro.concluidos,
            em_voo: registro.em_voo,
            pendentes: registro.pendentes,
            transferidos_cancelados: registro.transferidos_cancelados,
            transferidos: registro.transferidos ?? null,
            cancelados: registro.cancelados ?? null,
            fetched_at: registro.fetched_at,
            frescor, // "ao_vivo" | "recente"
            fonte: "OffVoos"
          }
        };
      })
    : aeroportosComClima;

  return {
    ok: true,
    fonte: "REDEMET / DECEA",
    aeroportos: aeroportosComOffVoos
  };
}

function interpretarMetar(metar) {
  const bruto = String(metar || "").toUpperCase();

  // Isola somente o METAR, sem TAF e mensagens adicionais
 const inicioMetar = bruto.indexOf("METAR ");
const inicioSpeci = bruto.indexOf("SPECI ");

let texto = inicioMetar >= 0
  ? bruto.slice(inicioMetar + 6)
  : inicioSpeci >= 0
    ? bruto.slice(inicioSpeci + 6)
    : bruto;

  // Remove tudo depois do fim da observação atual
const fimObservacao = texto.search(/(?:\\N|\n)(?:TAF|NÃO)/i);

if (fimObservacao >= 0) {
  texto = texto.slice(0, fimObservacao);
}

  texto = texto.trim();

  const grupos = texto.split(/\s+/).filter(Boolean);

  // Temperatura / ponto de orvalho: 25/21, M02/M05 etc.
  let temperatura = null;

  const tempGrupo = grupos.find((g) =>
    /^(M?\d{2})\/(M?\d{2})$/.test(g)
  );

  if (tempGrupo) {
    const temp = tempGrupo.split("/")[0];

    temperatura = temp.startsWith("M")
      ? -Number(temp.slice(1))
      : Number(temp);
  }

  // Visibilidade
  let visibilidade = null;
  const temCAVOK = grupos.includes("CAVOK");

  if (temCAVOK) {
    visibilidade = "10+ km (CAVOK)";
  } else {
    const visGrupo = grupos.find((g) =>
      /^\d{4}$/.test(g)
    );

    if (visGrupo) {
      const metros = Number(visGrupo);

      visibilidade =
        metros >= 9999
          ? "10+ km"
          : (metros / 1000).toFixed(1).replace(".0", "") + " km";
    }
  }

  // Fenômenos meteorológicos usando grupos completos
  const trovoada = grupos.some((g) =>
    /^[-+]?(TS|TSRA|VCTS)$/.test(g)
  );

  const chuva = grupos.some((g) =>
    /^[-+]?(RA|DZ|SHRA)$/.test(g)
  );

  const nevoa = grupos.some((g) =>
    /^(FG|BR|HZ|MIFG|BCFG|FZFG)$/.test(g)
  );

  // CAVOK implies no significant clouds below 5000ft, no need to check layers
  const ovc = !temCAVOK && grupos.some((g) => /^OVC\d{3}/.test(g));
  const bkn = !temCAVOK && grupos.some((g) => /^BKN\d{3}/.test(g));
  const sct = !temCAVOK && grupos.some((g) => /^SCT\d{3}/.test(g));
  const few = !temCAVOK && grupos.some((g) => /^FEW\d{3}/.test(g));

  let icone = "☀️";
  let tempo = "Céu claro";

  if (trovoada) {
    icone = "⛈️";
    tempo = "Trovoada";
  } else if (chuva) {
    icone = "🌧️";
    tempo = "Chuva";
  } else if (nevoa) {
    icone = "🌫️";
    tempo = "Névoa";
  } else if (ovc || bkn) {
    icone = "☁️";
    tempo = "Nublado";
  } else if (sct) {
    icone = "🌤️";
    tempo = "Parcialmente nublado";
  } else if (few) {
    icone = "🌤️";
    tempo = "Poucas nuvens";
  }

  // Horário da observação METAR
  let horarioUTC = null;

  const horaGrupo = grupos.find((g) =>
    /^\d{6}Z$/.test(g)
  );

  if (horaGrupo) {
    horarioUTC =
      horaGrupo.slice(2, 4) +
      ":" +
      horaGrupo.slice(4, 6) +
      " UTC";
  }

  // Vento: METAR wind group — VRB05KT, 18012KT, 09015G25KT, 00000KT
  let vento = null;
  const ventGrupo = grupos.find((g) => /^(VRB|\d{3})\d{2,3}(G\d{2,3})?KT$/.test(g));
  if (ventGrupo) {
    if (/^00000KT$/.test(ventGrupo)) {
      vento = "Calmo";
    } else if (ventGrupo.startsWith("VRB")) {
      const velMatch = ventGrupo.match(/VRB(\d+)/);
      const vel = velMatch ? Number(velMatch[1]) : 0;
      vento = `variável/${vel}kt`;
    } else {
      const dir = ventGrupo.slice(0, 3);
      const vel = Number(ventGrupo.slice(3, 5));
      const gustMatch = ventGrupo.match(/G(\d+)KT$/);
      vento = `${dir}\xb0/${vel}kt` + (gustMatch ? ` (raj. ${Number(gustMatch[1])}kt)` : "");
    }
  }

  // Teto (ceiling): menor camada BKN ou OVC (CAVOK = sem teto restritivo)
  let teto = null;
  const camadasTeto = temCAVOK ? [] : grupos.filter((g) => /^(OVC|BKN)\d{3}/.test(g));
  const camadasSCT = temCAVOK ? [] : grupos.filter((g) => /^SCT\d{3}/.test(g));
  if (camadasTeto.length) {
    const ft = Number(camadasTeto[0].slice(3)) * 100;
    const tipo = camadasTeto[0].startsWith("OVC") ? "nublado" : "semi-nublado";
    teto = `${ft.toLocaleString("pt-BR")}ft (${tipo})`;
  } else if (camadasSCT.length) {
    const ft = Number(camadasSCT[0].slice(3)) * 100;
    teto = `${ft.toLocaleString("pt-BR")}ft (disperso)`;
  }

  return {
    temperatura,
    visibilidade,
    vento,
    teto,
    icone,
    tempo,
    horarioUTC
  };
}

/* =========================================================================
   OFFVOOS — OPERAÇÃO OFFSHORE (integração autorizada)
   =========================================================================
   Uso autorizado pelo responsável/parceiro OffVoos em 2026-09-17 (registro
   interno desta decisão — ver relatório da missão "HOME 2.0 + AEROPORTOS
   OFFSHORE + OFFVOOS AO VIVO"). Mesmo autorizados, seguimos as regras da
   missão: 1 fetch por aeroporto a cada ~5min (subiu de 3min em
   2026-09-19 por orçamento de escrita KV, ver docs/KV-BUDGET.md — ainda
   bem mais espaçado que os 60s do próprio site), sequencial (nunca
   paralelo, nunca thundering herd),
   sempre servindo do CACHE (KV) pro frontend — nenhum visitante do OWNews
   jamais faz uma requisição direta ao OffVoos.

   Endpoint reauditado ao vivo em 2026-09-17: GET /<slug>/tbody?d=YYYY-MM-DD
   retorna um fragmento HTML (não JSON) contendo blocos
   <div class="mc-kpi-label">RÓTULO</div><div class="mc-kpi-val">VALOR</div>
   — parser abaixo lê por RÓTULO (semântica), nunca por posição.

   Nota sobre "SBFS" vs "SBST": a REDEMET reconhece "SBFS" como o Heliporto
   Farol de São Tomé (confirmado via resposta real da API). O painel do
   OffVoos para a mesma região usa internamente o identificador "SBST" (só
   no título da página deles). Não temos como confirmar com certeza se são
   o mesmo código formal — por isso NÃO forçamos equivalência: usamos
   "SBFS" como identificador OWNews (é o que a REDEMET reconhece pra
   meteorologia) e apontamos pra esse painel do OffVoos só pelo slug
   ("sao-tome"), que foi testado e retorna dados operacionais reais. */
const OFFVOOS_HUBS = [
  { icao: "SBJR", slugOffVoos: "jacarepagua" },
  { icao: "SBMI", slugOffVoos: "marica" },
  { icao: "SBCB", slugOffVoos: "cabo-frio" },
  { icao: "SBME", slugOffVoos: "macae" },
  { icao: "SBFS", slugOffVoos: "sao-tome" },
  { icao: "SBVT", slugOffVoos: "vitoria" },
  { icao: "SBAR", slugOffVoos: "aracaju" },
  { icao: "SBSV", slugOffVoos: "salvador" },
  { icao: "SBFZ", slugOffVoos: "fortaleza" },
  { icao: "SBOI", slugOffVoos: "oiapoque" },
  { icao: "SBMQ", slugOffVoos: "macapa" }
];

const OFFVOOS_TIMEOUT_MS = 8000;
// Política de "stale" (item 27 da missão) — nunca aplicada pelo coletor
// (que só grava fetched_at), sempre calculada em tempo de resposta em
// classificarFrescorOffVoos, pra refletir a idade real no momento em que
// alguém de fato consulta /aeroportos.
const OFFVOOS_FRESCOR_AO_VIVO_MS = 10 * 60 * 1000;   // até 10min: "ao vivo"
const OFFVOOS_FRESCOR_RECENTE_MS = 30 * 60 * 1000;   // 10–30min: mostra horário, sem "ao vivo"
                                                       // >30min: oculta métricas operacionais

function dataHojeBRT() {
  // BRT = UTC-3 (Brasil não usa horário de verão atualmente). Calculado a
  // cada chamada — nunca em escopo de módulo (Workers "congela" o relógio
  // fora de um handler; ver nota idêntica em IBAMA_URL_BASE acima).
  const agoraBRT = new Date(Date.now() - 3 * 3600000);
  const y = agoraBRT.getUTCFullYear();
  const m = String(agoraBRT.getUTCMonth() + 1).padStart(2, "0");
  const d = String(agoraBRT.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Parser por semântica (label -> valor), não por posição — item 72 da
// missão. Retorna null (nunca zeros inventados) se a estrutura não for
// reconhecida, pra classificarFrescorOffVoos tratar como indisponível.
function parseOffVoosTbody(html) {
  const blocos = [
    ...String(html || "").matchAll(
      /<div class="mc-kpi-label">([^<]*)<\/div>\s*<div class="mc-kpi-val">([^<]*)<\/div>/g
    )
  ];
  if (!blocos.length) return null;

  const mapa = {};
  for (const [, label, val] of blocos) mapa[label.trim()] = val.trim();

  const numOuNull = (s) => (typeof s === "string" && /^\d+$/.test(s)) ? parseInt(s, 10) : null;

  const tc = numOuNull(mapa["Transf. + canc."]);
  // mc-kpi-sub breakdown: "N transf. · M canc." (both), "N transf." (only transf),
  // "N canc." (only canc), or absent when KPI=0. Separates the aggregate reliably.
  const raw = String(html || "");
  const bothMatch = raw.match(/(\d+)\s+transf\.\s+·\s+(\d+)\s+canc\./);
  const transfOnly = !bothMatch && raw.match(/(\d+)\s+transf\.(?!\s+[·])/);
  const cancOnly = !bothMatch && !transfOnly && raw.match(/(\d+)\s+canc\.(?!\s+[·])/);
  let transferidos, cancelados;
  if (bothMatch) {
    transferidos = parseInt(bothMatch[1], 10);
    cancelados = parseInt(bothMatch[2], 10);
  } else if (transfOnly) {
    transferidos = parseInt(transfOnly[1], 10);
    cancelados = 0;
  } else if (cancOnly) {
    transferidos = 0;
    cancelados = parseInt(cancOnly[1], 10);
  } else {
    transferidos = tc === 0 ? 0 : null;
    cancelados = tc === 0 ? 0 : null;
  }

  return {
    total: numOuNull(mapa["Voos"]),
    concluidos: numOuNull(mapa["Pousados"]),
    em_voo: numOuNull(mapa["Em voo"]),
    pendentes: numOuNull(mapa["Pendentes"]),
    transferidos_cancelados: tc,
    transferidos,
    cancelados
  };
}

async function coletarOffVoosHub(hub) {
  const dia = dataHojeBRT();
  const agoraISO = new Date().toISOString();
  const base = { airport: hub.icao, date: dia, source: "OffVoos", fetched_at: agoraISO, source_updated_at: null };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), OFFVOOS_TIMEOUT_MS);
  try {
    const resposta = await fetch(
      `https://offvoos.com.br/${hub.slugOffVoos}/tbody?d=${dia}`,
      {
        headers: {
          "User-Agent": "OWNews/1.0 (+https://ownews.com.br) - integracao autorizada pelo parceiro OffVoos (2026-09-17)",
          Accept: "text/html"
        },
        signal: controller.signal
      }
    );
    clearTimeout(timeoutId);

    if (!resposta.ok) {
      return { ...base, total: null, concluidos: null, em_voo: null, pendentes: null, transferidos_cancelados: null, transferidos: null, cancelados: null, status: "error", erro: `HTTP ${resposta.status}` };
    }

    const html = await resposta.text();
    const dados = parseOffVoosTbody(html);
    if (!dados) {
      return { ...base, total: null, concluidos: null, em_voo: null, pendentes: null, transferidos_cancelados: null, transferidos: null, cancelados: null, status: "error", erro: "estrutura HTML não reconhecida" };
    }

    return { ...base, ...dados, status: "ok" };
  } catch (erro) {
    clearTimeout(timeoutId);
    return { ...base, total: null, concluidos: null, em_voo: null, pendentes: null, transferidos_cancelados: null, transferidos: null, cancelados: null, status: "error", erro: erro.name === "AbortError" ? "timeout" : erro.message };
  }
}

async function obterBackoffOffVoosDoKV(env) {
  try {
    if (!env.SAUDE_KV) return null;
    const bruto = await env.SAUDE_KV.get("offvoos_backoff");
    return bruto ? JSON.parse(bruto) : null;
  } catch { return null; }
}

async function gravarBackoffOffVoosNoKV(env, dados) {
  try {
    if (!env.SAUDE_KV) return;
    await env.SAUDE_KV.put("offvoos_backoff", JSON.stringify(dados));
  } catch { /* observabilidade/proteção nunca pode quebrar o coletor */ }
}

// Sequencial (nunca Promise.all) por respeito à infraestrutura do parceiro
// (item 30/16) — mesmo autorizados, não geramos rajada simultânea de 11
// requisições. Backoff exponencial (até 15min) se TODOS os hubs falharem
// em sequência, pra nunca martelar o OffVoos durante uma indisponibilidade.
async function coletarTodosOffVoos(env, anteriorConhecido, persistir) {
  const backoff = await obterBackoffOffVoosDoKV(env);
  if (backoff && backoff.ate && Date.now() < backoff.ate) {
    return { pulou_por_backoff: true, motivo: backoff.motivo, ate: backoff.ate };
  }

  const resultados = [];
  for (const hub of OFFVOOS_HUBS) {
    resultados.push(await coletarOffVoosHub(hub));
  }

  const todasFalharam = resultados.every((r) => r.status === "error");
  if (todasFalharam) {
    const falhasAnteriores = (backoff && backoff.falhas_consecutivas) || 0;
    const novasFalhas = falhasAnteriores + 1;
    const atrasoMs = Math.min(15 * 60000, 3 * 60000 * Math.pow(2, novasFalhas - 1));
    await gravarBackoffOffVoosNoKV(env, {
      falhas_consecutivas: novasFalhas,
      motivo: "todos os aeroportos falharam na última coleta",
      ate: Date.now() + atrasoMs
    });
  } else if (backoff && ((backoff.falhas_consecutivas || 0) > 0 || (backoff.ate || 0) > Date.now())) {
    // KV Budget 2.1: o registro de reset {falhas:0, ate:0} continuava "truthy"
    // e era regravado a cada ciclo (5 min) para sempre (+288 PUTs/dia).
    await gravarBackoffOffVoosNoKV(env, { falhas_consecutivas: 0, motivo: null, ate: 0 });
  }

  const registro = {
    atualizado_em: new Date().toISOString(),
    aeroportos: resultados
  };
  // Write-if-changed: só persiste quando os dados de voo mudam.
  // Exclui fetched_at/source_updated_at (variam a cada ciclo, mesmo sem mudança real)
  // para não gerar 288 puts/dia desnecessários. Adiciona 1 GET/ciclo (desprezível
  // vs. cota de 100K leituras/dia do plano Free).
  // KV Budget 2.1: o snapshot vive no storage do próprio OffVoosPoller
  // (quota de Durable Object, separada do Workers KV — era o 2º maior
  // consumidor de PUTs da conta). Write-if-changed mantido.
  try {
    if (typeof persistir === "function") {
      const _fp = arr => JSON.stringify((arr || []).map(({ fetched_at, source_updated_at, ...d }) => d));
      if (_fp(registro.aeroportos) !== _fp(anteriorConhecido && anteriorConhecido.aeroportos)) await persistir(registro);
    }
  } catch { /* nunca derruba o coletor */ }

  return registro;
}

// Leitura: pergunta ao OffVoosPoller; se o DO não responder, cai no último
// snapshot legado em KV (só leitura — ninguém mais grava essa chave).
async function obterSnapshotOffVoosDoKV(env) {
  try {
    if (env.OFFVOOS_DO) {
      const r = await env.OFFVOOS_DO.get(env.OFFVOOS_DO.idFromName("global")).fetch("https://offvoos-poller.interno/snapshot");
      if (r.ok) { const j = await r.json(); if (j && j.aeroportos) return j; }
    }
  } catch { /* fallback abaixo */ }
  try {
    if (!env.SAUDE_KV) return null;
    const bruto = await env.SAUDE_KV.get("offvoos_snapshot");
    return bruto ? JSON.parse(bruto) : null;
  } catch { return null; }
}

// Zero ≠ desconhecido (item 21): "sem_dados" quando fetch falhou/nunca
// rodou; nunca convertido pra 0. Frescor sempre calculado no momento da
// resposta (não gravado), pra refletir a idade real na hora do request.
function classificarFrescorOffVoos(registroAeroporto) {
  if (!registroAeroporto || registroAeroporto.status !== "ok") return "sem_dados";
  const idadeMs = Date.now() - new Date(registroAeroporto.fetched_at).getTime();
  if (!Number.isFinite(idadeMs)) return "sem_dados";
  if (idadeMs <= OFFVOOS_FRESCOR_AO_VIVO_MS) return "ao_vivo";
  if (idadeMs <= OFFVOOS_FRESCOR_RECENTE_MS) return "recente";
  return "indisponivel"; // dado velho demais — nunca exibido como operacional
}

/* =========================================================================
   VARREDURA EDITORIAL DE HORA EM HORA (Fase 7, 2026-09-18)
   =========================================================================
   "Abandonar a ideia de só 6 rodadas por dia" SEM adicionar cron trigger
   nenhum (a conta já está em 5/5, ver decisão documentada abaixo, no
   OffVoosPoller) — mesmo mecanismo de Durable Object Alarm, agora
   cobrindo as 24h do dia, não só a janela 05:50-19:50 dos 2 crons
   originais (que continuam intocados, disparando normalmente; esta
   varredura é ADICIONAL, nunca substitui).

   Por que ALTERNA Grupo A/B a cada hora (nunca os dois juntos na mesma
   invocação): a causa raiz já documentada em processarNoticias (duplicata
   cara em subrequests) foi corrigida, mas rodar ANP+Petrobras+PPSA+EPE+
   Marinha+ANTAQ juntos ainda soma ~40-50 subrequests — perto demais do
   teto do plano Free pra arriscar em produção. Alternando, cada grupo é
   verificado a cada 2h (contra as ~2,5-3h dos crons fixos, mas agora
   cobrindo TAMBÉM a madrugada) — ainda uma melhoria real, com folga segura
   de orçamento. */
export class EditorialPoller {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.pronto = this.inicializar();
  }

  async inicializar() {
    const alarmeExiste = await this.state.storage.getAlarm();
    if (!alarmeExiste) await this.state.storage.setAlarm(Date.now() + 5000);
  }

  async fetch() {
    await this.pronto;
    return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json" } });
  }

  async alarm() {
    // Rotação de 4 turnos (2026-09-19, Source Registry — subiu de 3 pra 4):
    // A/B/C/D — turno 3 = Grupo D (Transocean/SBM Offshore, internacional,
    // ver executarAtualizacaoInternacional). A/B/C mantêm a mesma lógica de
    // antes (2026-09-18: A/B a cada ~4h em vez de ~3h com a rotação maior,
    // mas os crons fixos "50 .../20 ..." continuam garantindo A/B a cada
    // ~3h de qualquer forma — perda real pequena frente ao ganho de mais
    // uma fonte verificada por hora).
    // Rotação de 5 turnos (2026-09-27, expansão do Source Registry —
    // subiu de 4 pra 5): A/B/C/D/E — turno 4 = Grupo E (imprensa
    // especializada BR: Portos e Navios + MegaWhat, ver
    // executarAtualizacaoImprensaBR). A/B seguem garantidos a cada ~3h
    // pelos 2 crons fixos, independentemente desta rotação.
    // 26/12/2026 (Oliver: "notícias sempre novas o tempo todo"): a rotação
    // de 5 turnos lia a imprensa (C = PetroNotícias/epbr/FUP/Sindipetro/
    // Macaé/Agência Brasil, D = internacional) só a cada 5 h, enquanto os
    // órgãos oficiais (A/B), que quase não publicam, já têm 2 crons fixos.
    // Agora a varredura horária privilegia a imprensa: C e D a cada 3 h,
    // E e A a cada 6 h; B segue só nos crons fixos. Mesmo orçamento de
    // subrequests por execução — só muda QUAL grupo roda em cada hora.
    const ROTACAO_EDITORIAL = ["C", "D", "E", "C", "D", "A"];
    const turnoAnterior = Number((await this.state.storage.get("turno")) ?? 0) || 0;
    const proximoTurno = (turnoAnterior + 1) % ROTACAO_EDITORIAL.length;
    const grupo = ROTACAO_EDITORIAL[turnoAnterior % ROTACAO_EDITORIAL.length];
    await this.state.storage.put("turno", proximoTurno);

    const inicio = Date.now();
    let resultado = null;
    let erro = null;
    // Um orçamento de subrequests para a invocação INTEIRA (turno + guarda + Telegram).
    const envExec = comOrcamento(this.env);
    try {
      resultado = grupo === "B"
        ? await executarAtualizacaoNovasFontes(envExec)
        : grupo === "C"
        ? await executarAtualizacaoTerceiraFonte(envExec)
        : grupo === "D"
        ? await executarAtualizacaoInternacional(envExec)
        : grupo === "E"
        ? await executarAtualizacaoImprensaEspecializada(envExec)
        : await executarAtualizacaoPrincipal(envExec);
    } catch (e) {
      erro = e.message;
      console.error("[EditorialPoller] erro na varredura horária:", e.message);
    }

    const fim = Date.now();
    await registrarExecucaoEmKV(this.env, {
      grupo,
      trigger_cron: "hourly-alarm",
      origem: "varredura_horaria",
      inicio: new Date(inicio).toISOString(),
      fim: new Date(fim).toISOString(),
      duracao_ms: fim - inicio,
      orcamento: { limite: ORC_LIMITE, usados: envExec.__orc.usados, adiadas: envExec.__orc.adiadas },
      resultados: resultado ? resultado.resultados : null,
      erro
    });
    if (resultado) await acumularGateEditorial(this.env, resultado.resultados, envExec.__orc);

    // Stale guard (P0.3/P0.4, Missão Contínua — "Home precisa estar viva"):
    // a rotação normal já cobre cada grupo pelo menos a cada ~4h, mas isso
    // ainda deixa uma janela real onde a Hero pode ficar velha se o grupo
    // do turno atual não achar nada novo. Em vez de aceitar isso
    // silenciosamente, quando a publicação mais recente já passa de 6h,
    // roda uma passada extra do Grupo A (ANP+Petrobras — as duas fontes
    // mais confiáveis/baratas) MESMO fora do turno normal, antes de
    // reagendar. Nunca inventa notícia — só garante que uma tentativa real
    // de descoberta aconteceu antes de aceitar "não há nada novo".
    try {
      gastarOrcamento(envExec, 1);
      const horasSemPublicar = await horasDesdeUltimaPublicacao(this.env);
      // P0 31/10: a guarda rodava o Grupo A na MESMA invocação do turno — sem
      // publicação, toda hora, somando ~10–20 subrequests ao turno e estourando
      // o limite nas pautas novas. Agora só roda se sobrar orçamento para ela.
      const saldoGuarda = saldoOrcamento(envExec);
      if (horasSemPublicar !== null && horasSemPublicar > 6 && grupo !== "A" && saldoGuarda < 2 * CUSTO_FONTE + CUSTO_PAUTA_PT) {
        console.warn(`[EditorialPoller] guarda do Grupo A adiada: saldo ${saldoGuarda} subrequests após o turno ${grupo}.`);
      } else if (horasSemPublicar !== null && horasSemPublicar > 6 && grupo !== "A") {
        console.warn(`[EditorialPoller] Hero com ${horasSemPublicar.toFixed(1)}h — varredura extraordinária (Grupo A) além do turno normal (${grupo}).`);
        const extra = await executarAtualizacaoPrincipal(envExec);
        await registrarExecucaoEmKV(this.env, {
          grupo: "A",
          trigger_cron: "hourly-alarm-stale-guard",
          origem: "varredura_extraordinaria",
          inicio: new Date().toISOString(),
          fim: new Date().toISOString(),
          resultados: extra.resultados,
          erro: null
        });
      }
    } catch (e) {
      console.error("[EditorialPoller] erro no stale guard, ignorado com segurança:", e.message);
    }

    try {
      await executarRadarTelegram(this.env);
    } catch (e) {
      console.error("[Telegram via EditorialPoller] erro não tratado, ignorado com segurança:", e.message);
    }

    // Agenda Offshore crawler (1x/dia, throttled via SAUDE_KV) — só com saldo
    // de subrequests; senão tenta na próxima hora.
    try {
      if (saldoOrcamento(envExec) >= 12) await agendaEscanearFontes(this.env);
    } catch (e) {
      console.warn("[AgendaCrawler] erro isolado, ignorado:", e.message);
    }

    await this.state.storage.setAlarm(Date.now() + intervaloVarreduraEditorialMs(Date.now()));
  }
}

/* Cadência da varredura (Topo Fresco, 2026-10-20): 30 min na janela
   operacional 05:20–20:20 BRT (08:20–23:20 UTC), 60 min fora dela. Cada
   grupo (A–E) passa a ser visto a cada ~2,5h de dia (antes ~5h). Custo por
   rodada medido: ~10–40 subrequests, 1–2 PUT em KV (ultima_execucao +
   gate_acum com dado); IA só para pauta nova (a frequência não multiplica
   chamadas de IA: pauta avaliada vai para o banco ou para a memória). */
function intervaloVarreduraEditorialMs(agoraMs) {
  const minutoUtc = new Date(agoraMs).getUTCHours() * 60 + new Date(agoraMs).getUTCMinutes();
  return minutoUtc >= 8 * 60 + 20 && minutoUtc < 23 * 60 + 20 ? 30 * 60000 : 60 * 60000;
}

async function garantirEditorialPollerAtivo(env) {
  try {
    if (!env.EDITORIAL_DO) return;
    const id = env.EDITORIAL_DO.idFromName("global");
    const stub = env.EDITORIAL_DO.get(id);
    await stub.fetch("https://editorial-poller.interno/ping");
  } catch { /* nunca derruba a requisição principal por causa disso */ }
}

/* -------------------------------------------------------------------------
   Agendamento do OffVoos: NÃO usa Cloudflare Cron Trigger.
   -------------------------------------------------------------------------
   Motivo (decisão técnica documentada, 2026-09-17/18): a conta já usa 5/5
   cron triggers do limite do plano Free (2 deste Worker + 3 do
   ownews-instagram-publisher) — confirmado ao vivo, o deploy com um 3º
   cron aqui falhou com o erro [code: 10072] "Free limit of 5 cron
   triggers per account". Isso é decisão de custo/plano (fora do escopo
   desta missão resolver sozinho), então em vez de pedir upgrade,
   resolvemos com um mecanismo que NÃO conta nesse limite: um Alarm de
   Durable Object (mesma API já usada por PageViews, no Worker
   ownews-git, pra limpar linhas antigas de hora em hora). Um Alarm se
   reagenda indefinidamente sozinho (this.state.storage.setAlarm dentro
   do próprio alarm()) e sobrevive à hibernação do Worker — não precisa de
   nenhum cron externo disparando. Zero custo adicional, zero mudança de
   plano. */
export class OffVoosPoller {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.pronto = this.inicializar();
  }

  async inicializar() {
    const alarmeExiste = await this.state.storage.getAlarm();
    if (!alarmeExiste) {
      // Primeira ativação: dispara quase de imediato pra já existir um
      // snapshot sem precisar esperar 3min pela primeira leitura.
      await this.state.storage.setAlarm(Date.now() + 2000);
    }
  }

  async fetch(request) {
    await this.pronto;
    if (request && new URL(request.url).pathname === "/snapshot") {
      const snap = await this.state.storage.get("snapshot");
      const verificadoEm = await this.state.storage.get("verificado_em");
      return new Response(JSON.stringify(snap ? Object.assign({}, snap, { verificado_em: verificadoEm || null }) : null), { headers: { "Content-Type": "application/json" } });
    }
    return new Response(JSON.stringify({ ok: true, alarme_ativo: true }), {
      headers: { "Content-Type": "application/json" }
    });
  }

  async alarm() {
    try {
      let anterior = await this.state.storage.get("snapshot");
      if (!anterior && this.env.SAUDE_KV) { try { anterior = JSON.parse(await this.env.SAUDE_KV.get("offvoos_snapshot") || "null"); } catch { anterior = null; } }
      const reg = await coletarTodosOffVoos(this.env, anterior || null, (r) => this.state.storage.put("snapshot", r));
      // 04/11/2026: o snapshot só é regravado quando o voo MUDA (write-if-changed); sem este registro o
      // /saude via "stale" em madrugada calma com o poller funcionando. Storage do DO, não KV.
      if (reg && (reg.aeroportos || []).some((a) => a.status === "ok")) await this.state.storage.put("verificado_em", new Date().toISOString());
    } catch (e) {
      console.error("[OffVoos DO] erro na coleta, será tentado de novo no próximo ciclo:", e.message);
    }
    // Sempre reagenda — mesmo se a coleta falhou (o próprio backoff interno
    // de coletarTodosOffVoos já cuida de não martelar o OffVoos durante uma
    // indisponibilidade; aqui só garantimos que o loop nunca morre).
    // Intervalo: 3min→5min em 2026-09-19 (auditoria KV). Mantido em 5min
    // porque write-if-changed (implementado em coletarTodosOffVoos na mesma
    // auditoria de 2026-10-15) já elimina a maioria dos PUTs — só escreve
    // quando os dados reais de voo mudam, reduzindo de ~288/dia para ~30-80/dia.
    // O intervalo de 5min preserva o label "ao vivo" (threshold: 10min).
    await this.state.storage.setAlarm(Date.now() + 5 * 60000);
  }
}

// Chamado sempre que alguém consulta dado ligado a OffVoos — barato (a DO
// já ativa não faz nada além de responder "ok"; só a PRIMEIRA chamada de
// verdade agenda o alarme inicial). Autocurativo: se o loop de alarm()
// alguma vez morrer por algum motivo, a próxima visita ao /aeroportos ou
// /offvoos religa sozinho.
async function garantirOffVoosPollerAtivo(env) {
  try {
    if (!env.OFFVOOS_DO) return;
    const id = env.OFFVOOS_DO.idFromName("global");
    const stub = env.OFFVOOS_DO.get(id);
    await stub.fetch("https://offvoos-poller.interno/ping");
  } catch { /* nunca derruba a requisição principal por causa disso */ }
}

/* =========================================================================
   MERCADO OFFSHORE — cotações reais (Home 3.0, 2026-09-18)
   =========================================================================
   Fonte: endpoint público de gráfico da Yahoo Finance
   (query1.finance.yahoo.com/v8/finance/chart/<símbolo>) — sem chave, sem
   cadastro, sem custo. É o mesmo tipo de endpoint somente-leitura usado por
   um número muito grande de projetos de código aberto pra exibir cotação
   de referência; não faz scraping de HTML nem contorna autenticação. Uso
   responsável: 1 fetch por ticker a cada ciclo do poller (~5min, nunca por
   visitante), sempre servido do cache (KV) — arquitetura idêntica à do
   OffVoos. Se este endpoint algum dia parar de responder, o painel some
   (ver classificarFrescorMercado) — o resto do OWNews nunca quebra por
   causa disso.

   REGRA ABSOLUTA (item 20/82 da missão): só entra ticker CONFIRMADO ao
   vivo contra esta mesma fonte antes de ser adicionado aqui — nenhum
   symbol foi digitado "de memória" sem teste. Empresa sem ticker
   confirmado fica com ownership PRIVATE/SUBSIDIARY/UNKNOWN e NUNCA recebe
   preço/variação inventados. */
const MERCADO_MACRO = [
  { id: "brent", nome: "Brent", ticker: "BZ=F", unidade: "barril" },
  { id: "wti", nome: "WTI", ticker: "CL=F", unidade: "barril" },
  { id: "gas_natural", nome: "Gás Natural", ticker: "NG=F", unidade: "MMBtu" },
  { id: "usd_brl", nome: "USD/BRL", ticker: "USDBRL=X", unidade: "câmbio" },
  { id: "eur_brl", nome: "EUR/BRL", ticker: "EURBRL=X", unidade: "câmbio" },
  { id: "ouro", nome: "Ouro", ticker: "GC=F", unidade: "onça-troy" },
  { id: "prata", nome: "Prata", ticker: "SI=F", unidade: "onça-troy" },
  { id: "minerio_ferro", nome: "Minério de Ferro", ticker: "TIO=F", unidade: "tonelada" }
];

const MERCADO_EMPRESAS = [
  // ---- Perfuração/Drilling ----
  { id: "seadrill", nome: "Seadrill", ticker: "SDRL", bolsa: "NYSE", categoria: "perfuracao", ownership: "PUBLICLY_TRADED" },
  { id: "transocean", nome: "Transocean", ticker: "RIG", bolsa: "NYSE", categoria: "perfuracao", ownership: "PUBLICLY_TRADED" },
  { id: "valaris", nome: "Valaris", ticker: "VAL", bolsa: "NYSE", categoria: "perfuracao", ownership: "PUBLICLY_TRADED" },
  { id: "noble", nome: "Noble Corporation", ticker: "NE", bolsa: "NYSE", categoria: "perfuracao", ownership: "PUBLICLY_TRADED" },
  { id: "nabors", nome: "Nabors Industries", ticker: "NBR", bolsa: "NYSE", categoria: "perfuracao", ownership: "PUBLICLY_TRADED" },
  { id: "odfjell", nome: "Odfjell Drilling", ticker: "ODL.OL", bolsa: "Oslo", categoria: "perfuracao", ownership: "PUBLICLY_TRADED" },
  { id: "cosl", nome: "COSL", ticker: "2883.HK", bolsa: "Hong Kong", categoria: "perfuracao", ownership: "PUBLICLY_TRADED" },
  { id: "constellation", nome: "Constellation", ticker: null, bolsa: null, categoria: "perfuracao", ownership: "PRIVATE" },
  { id: "foresea", nome: "Foresea", ticker: null, bolsa: null, categoria: "perfuracao", ownership: "PRIVATE" },
  { id: "ventura-offshore", nome: "Ventura Offshore", ticker: null, bolsa: null, categoria: "perfuracao", ownership: "PRIVATE" },

  // ---- Produção/FPSO ----
  { id: "sbm-offshore", nome: "SBM Offshore", ticker: "SBMO.AS", bolsa: "Euronext Amsterdam", categoria: "producao_fpso", ownership: "PUBLICLY_TRADED" },
  { id: "bw-offshore", nome: "BW Offshore", ticker: "BWO.OL", bolsa: "Oslo", categoria: "producao_fpso", ownership: "PUBLICLY_TRADED" },
  { id: "yinson", nome: "Yinson Holdings", ticker: "7293.KL", bolsa: "Bursa Malaysia", categoria: "producao_fpso", ownership: "PUBLICLY_TRADED" },
  { id: "petrobras", nome: "Petrobras", ticker: "PETR4.SA", bolsa: "B3", categoria: "producao_fpso", ownership: "PUBLICLY_TRADED" },
  { id: "modec", nome: "MODEC", ticker: null, bolsa: null, categoria: "producao_fpso", ownership: "SUBSIDIARY" },
  { id: "ocyan", nome: "Ocyan", ticker: null, bolsa: null, categoria: "producao_fpso", ownership: "PRIVATE" },
  { id: "altera", nome: "Altera Infrastructure", ticker: null, bolsa: null, categoria: "producao_fpso", ownership: "PRIVATE" },

  // ---- Subsea/ROV ----
  { id: "subsea7", nome: "Subsea7", ticker: "SUBC.OL", bolsa: "Oslo", categoria: "subsea_rov", ownership: "PUBLICLY_TRADED" },
  { id: "technipfmc", nome: "TechnipFMC", ticker: "FTI", bolsa: "NYSE", categoria: "subsea_rov", ownership: "PUBLICLY_TRADED" },
  { id: "oceaneering", nome: "Oceaneering", ticker: "OII", bolsa: "NYSE", categoria: "subsea_rov", ownership: "PUBLICLY_TRADED" },
  { id: "dof-group", nome: "DOF Group", ticker: "DOFG.OL", bolsa: "Oslo", categoria: "subsea_rov", ownership: "PUBLICLY_TRADED" },
  { id: "fugro", nome: "Fugro", ticker: "FUR.AS", bolsa: "Euronext Amsterdam", categoria: "subsea_rov", ownership: "PUBLICLY_TRADED" },
  { id: "saipem", nome: "Saipem", ticker: "SPM.MI", bolsa: "Milão", categoria: "subsea_rov", ownership: "PUBLICLY_TRADED" },
  { id: "oceanpact", nome: "OceanPact", ticker: null, bolsa: null, categoria: "subsea_rov", ownership: "PRIVATE" },

  // ---- Serviços de Poço/Oilfield Services ----
  { id: "slb", nome: "SLB", ticker: "SLB", bolsa: "NYSE", categoria: "servicos_poco", ownership: "PUBLICLY_TRADED" },
  { id: "halliburton", nome: "Halliburton", ticker: "HAL", bolsa: "NYSE", categoria: "servicos_poco", ownership: "PUBLICLY_TRADED" },
  { id: "baker-hughes", nome: "Baker Hughes", ticker: "BKR", bolsa: "Nasdaq", categoria: "servicos_poco", ownership: "PUBLICLY_TRADED" },
  { id: "weatherford", nome: "Weatherford", ticker: "WFRD", bolsa: "Nasdaq", categoria: "servicos_poco", ownership: "PUBLICLY_TRADED" },
  { id: "nov", nome: "NOV Inc.", ticker: "NOV", bolsa: "NYSE", categoria: "servicos_poco", ownership: "PUBLICLY_TRADED" },

  // ---- Operadoras ----
  { id: "equinor", nome: "Equinor", ticker: "EQNR", bolsa: "NYSE", categoria: "operadoras", ownership: "PUBLICLY_TRADED" },
  { id: "shell", nome: "Shell", ticker: "SHEL", bolsa: "NYSE", categoria: "operadoras", ownership: "PUBLICLY_TRADED" },
  { id: "exxonmobil", nome: "ExxonMobil", ticker: "XOM", bolsa: "NYSE", categoria: "operadoras", ownership: "PUBLICLY_TRADED" },
  { id: "chevron", nome: "Chevron", ticker: "CVX", bolsa: "NYSE", categoria: "operadoras", ownership: "PUBLICLY_TRADED" },
  { id: "totalenergies", nome: "TotalEnergies", ticker: "TTE", bolsa: "NYSE", categoria: "operadoras", ownership: "PUBLICLY_TRADED" },
  { id: "bp", nome: "bp", ticker: "BP", bolsa: "NYSE", categoria: "operadoras", ownership: "PUBLICLY_TRADED" },
  { id: "eni", nome: "Eni", ticker: "E", bolsa: "NYSE", categoria: "operadoras", ownership: "PUBLICLY_TRADED" },
  { id: "galp", nome: "Galp Energia", ticker: "GALP.LS", bolsa: "Lisboa", categoria: "operadoras", ownership: "PUBLICLY_TRADED" },
  { id: "repsol", nome: "Repsol", ticker: "REP.MC", bolsa: "Madri", categoria: "operadoras", ownership: "PUBLICLY_TRADED" },
  { id: "murphy", nome: "Murphy Oil", ticker: "MUR", bolsa: "NYSE", categoria: "operadoras", ownership: "PUBLICLY_TRADED" },
  { id: "apa", nome: "APA Corporation", ticker: "APA", bolsa: "Nasdaq", categoria: "operadoras", ownership: "PUBLICLY_TRADED" },
  { id: "prio", nome: "PRIO", ticker: "PRIO3.SA", bolsa: "B3", categoria: "operadoras", ownership: "PUBLICLY_TRADED" },
  { id: "brava-energia", nome: "Brava Energia", ticker: "BRAV3.SA", bolsa: "B3", categoria: "operadoras", ownership: "PUBLICLY_TRADED" },
  { id: "petroreconcavo", nome: "PetroReconcavo", ticker: "RECV3.SA", bolsa: "B3", categoria: "operadoras", ownership: "PUBLICLY_TRADED" },
  { id: "petrochina", nome: "PetroChina", ticker: "0857.HK", bolsa: "Hong Kong", categoria: "operadoras", ownership: "PUBLICLY_TRADED" },
  { id: "petronas", nome: "Petronas", ticker: null, bolsa: null, categoria: "operadoras", ownership: "PRIVATE" },

  // ---- Apoio Marítimo/OSV ----
  { id: "tidewater", nome: "Tidewater", ticker: "TDW", bolsa: "NYSE", categoria: "apoio_maritimo", ownership: "PUBLICLY_TRADED" },
  { id: "solstad", nome: "Solstad Offshore", ticker: "SOFF.OL", bolsa: "Oslo", categoria: "apoio_maritimo", ownership: "PUBLICLY_TRADED" },
  { id: "wilson-sons", nome: "Wilson Sons", ticker: null, bolsa: null, categoria: "apoio_maritimo", ownership: "PRIVATE" },
  { id: "cbo", nome: "CBO", ticker: null, bolsa: null, categoria: "apoio_maritimo", ownership: "PRIVATE" },
  { id: "bram-offshore", nome: "Bram Offshore", ticker: null, bolsa: null, categoria: "apoio_maritimo", ownership: "PRIVATE" },
  { id: "starnav", nome: "Starnav", ticker: null, bolsa: null, categoria: "apoio_maritimo", ownership: "PRIVATE" },

  // ---- Engenharia/EPC/Industrial ----
  { id: "worley", nome: "Worley", ticker: "WOR.AX", bolsa: "ASX", categoria: "engenharia_epc", ownership: "PUBLICLY_TRADED" },
  { id: "aker-solutions", nome: "Aker Solutions", ticker: "AKSO.OL", bolsa: "Oslo", categoria: "engenharia_epc", ownership: "PUBLICLY_TRADED" },
  { id: "kongsberg", nome: "Kongsberg Gruppen", ticker: "KOG.OL", bolsa: "Oslo", categoria: "engenharia_epc", ownership: "PUBLICLY_TRADED" },
  { id: "siemens-energy", nome: "Siemens Energy", ticker: "ENR.DE", bolsa: "Frankfurt", categoria: "engenharia_epc", ownership: "PUBLICLY_TRADED" }
];

// Seleção curada pra Home (item 23: 8-12 indicadores, nunca o universo
// inteiro) — prioriza Brasil, perfuração, subsea, majors e o que já
// aparece nas notícias mais recentes do próprio OWNews.
const MERCADO_HOME_DESTAQUES = [
  "petrobras", "prio", "brava-energia", "seadrill", "transocean", "valaris",
  "subsea7", "technipfmc", "slb", "equinor", "shell"
];

const MERCADO_TIMEOUT_MS = 8000;
const MERCADO_FRESCOR_OK_MS = 15 * 60000; // até 15min: mostra cotação normalmente

async function buscarCotacaoYahoo(ticker) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), MERCADO_TIMEOUT_MS);
  try {
    const resposta = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}`,
      {
        headers: { "User-Agent": "OWNews/1.0 (+https://ownews.com.br) - painel de referencia, somente leitura", Accept: "application/json" },
        signal: controller.signal
      }
    );
    clearTimeout(timeoutId);
    if (!resposta.ok) return { ok: false, erro: `HTTP ${resposta.status}` };

    const dados = await resposta.json();
    const meta = dados?.chart?.result?.[0]?.meta;
    if (!meta || typeof meta.regularMarketPrice !== "number") {
      return { ok: false, erro: "sem meta/preço na resposta" };
    }

    return {
      ok: true,
      preco: meta.regularMarketPrice,
      moeda: meta.currency || null,
      variacao_percent: typeof meta.regularMarketChangePercent === "number" ? meta.regularMarketChangePercent : null,
      variacao_absoluta:
        typeof meta.regularMarketPrice === "number" && typeof meta.chartPreviousClose === "number"
          ? meta.regularMarketPrice - meta.chartPreviousClose
          : null,
      market_state: meta.marketState || null, // "REGULAR" | "CLOSED" | "PRE" | "POST" | etc — nunca traduzido como "ao vivo" sem checar
      source_timestamp: meta.regularMarketTime ? new Date(meta.regularMarketTime * 1000).toISOString() : null
    };
  } catch (erro) {
    clearTimeout(timeoutId);
    return { ok: false, erro: erro.name === "AbortError" ? "timeout" : erro.message };
  }
}

// Sequencial (nunca Promise.all) — mesmo princípio de respeito à fonte já
// aplicado ao OffVoos (item 30 da missão original, reaplicado aqui).
// Lista única (macro + só as PUBLICLY_TRADED com ticker) — é o que
// efetivamente gera 1 fetch cada. Achatada aqui pra poder ser dividida em
// lotes (ver "turno" abaixo).
const MERCADO_TICKERS_ATIVOS = [
  ...MERCADO_MACRO.map((m) => ({ tipo: "macro", ...m })),
  ...MERCADO_EMPRESAS.filter((e) => e.ownership === "PUBLICLY_TRADED" && e.ticker).map((e) => ({ tipo: "empresa", ...e }))
];

// Correção 2026-09-18 (mesma causa raiz já corrigida no pipeline editorial):
// ~50 fetches (8 macro + 42 empresas) numa invocação só estourava o limite
// de subrequests do Worker ("Too many subrequests by single Worker
// invocation"), derrubando o último ticker da lista (Siemens Energy),
// reproduzido ao vivo. Correção: cada alarme processa só METADE da lista,
// alternando (turno 0/1 guardado no storage da própria Durable Object) —
// cada ticker atualiza a cada ~10min em vez de ~5min, o que ainda é
// honesto pro rótulo "Mercado Agora, atualizado HH:MM" (nunca "tempo
// real"). O snapshot sempre contém TODOS os tickers: o lote não
// processado neste ciclo mantém o último valor válido conhecido (mesclado
// abaixo), nunca desaparece nem vira null por falta de vez.
async function coletarLoteMercado(env, turno, anteriorConhecido) {
  const agora = new Date().toISOString();
  const anterior = anteriorConhecido !== undefined ? anteriorConhecido : await obterSnapshotMercadoDoKV(env);
  const porId = new Map();
  if (anterior) {
    for (const item of [...(anterior.macro || []), ...(anterior.empresas || [])]) porId.set(item.id, item);
  }

  const meio = Math.ceil(MERCADO_TICKERS_ATIVOS.length / 2);
  const lote = turno === 0 ? MERCADO_TICKERS_ATIVOS.slice(0, meio) : MERCADO_TICKERS_ATIVOS.slice(meio);

  for (const item of lote) {
    const cot = await buscarCotacaoYahoo(item.ticker);
    porId.set(item.id, { ...item, ...cot, fetched_at: agora });
  }

  // Empresas privadas/sem ticker: sempre reafirmadas (nunca dependem de
  // fetch, nunca somem do mapa por não estarem em nenhum lote).
  for (const emp of MERCADO_EMPRESAS) {
    if (emp.ownership !== "PUBLICLY_TRADED" || !emp.ticker) {
      porId.set(emp.id, { ...emp, ok: null, preco: null, sem_cotacao: true, fetched_at: agora });
    }
  }

  const macro = MERCADO_MACRO.map((m) => porId.get(m.id)).filter(Boolean);
  const empresas = MERCADO_EMPRESAS.map((e) => porId.get(e.id)).filter(Boolean);

  // Corrigido em 2026-09-19 (auditoria de orçamento KV — docs/KV-BUDGET.md):
  // esta função só monta o registro agora; quem grava é sempre a chamadora
  // (coletarTodoMercado), que ainda precisa adicionar "ultimo_turno" antes
  // de persistir. Antes as duas gravavam a MESMA chave em sequência — dobro
  // de writes/dia (Mercado sozinho ia de ~288 pra ~576/dia) sem nenhum
  // ganho, já que a versão sem ultimo_turno nunca era lida por ninguém.
  return { atualizado_em: agora, macro, empresas };
}

// Usado pelo /run-mercado (diagnóstico manual). Só 1 lote por chamada —
// mesmo limite de subrequests por invocação vale aqui também; pra ver o
// snapshot completo rapidamente em diagnóstico, chame duas vezes (lote
// alterna sozinho via turno salvo no KV) ou espere os dois ciclos do
// Alarm (~10min, caminho normal de produção).
async function coletarTodoMercado(env, anteriorConhecido, persistir) {
  const anterior = anteriorConhecido !== undefined ? anteriorConhecido : await obterSnapshotMercadoDoKV(env);
  const turnoAnterior = anterior && typeof anterior.ultimo_turno === "number" ? anterior.ultimo_turno : 1;
  const turno = turnoAnterior === 0 ? 1 : 0;
  const registro = await coletarLoteMercado(env, turno, anterior);
  registro.ultimo_turno = turno;
  // KV Budget 2.1: o snapshot vive no storage do MercadoPoller (quota de
  // Durable Object, não Workers KV — eram ~144 PUTs/dia). /run-mercado
  // (diagnóstico) só coleta e devolve, sem persistir.
  try { if (typeof persistir === "function") await persistir(registro); } catch { /* nunca derruba o coletor */ }
  return registro;
}

async function obterSnapshotMercadoDoKV(env) {
  try {
    if (env.MERCADO_DO) {
      const r = await env.MERCADO_DO.get(env.MERCADO_DO.idFromName("global")).fetch("https://mercado-poller.interno/snapshot");
      if (r.ok) { const j = await r.json(); if (j && (j.macro || j.empresas)) return j; }
    }
  } catch { /* fallback abaixo */ }
  try {
    if (!env.SAUDE_KV) return null;
    const bruto = await env.SAUDE_KV.get("mercado_snapshot");
    return bruto ? JSON.parse(bruto) : null;
  } catch { return null; }
}

/* Mesmo mecanismo do OffVoosPoller: Durable Object Alarm, não Cron
   Trigger — a conta já está no limite de 5/5 cron triggers do plano Free
   (ver decisão documentada junto de OffVoosPoller). ~5min de intervalo:
   suficiente pra "Mercado Agora, atualizado HH:MM" sem fingir tempo real
   (item 12 da missão), e barato o bastante pra não sobrecarregar a Yahoo
   com ~42 tickers por ciclo. */
export class MercadoPoller {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.pronto = this.inicializar();
  }

  async inicializar() {
    const alarmeExiste = await this.state.storage.getAlarm();
    if (!alarmeExiste) await this.state.storage.setAlarm(Date.now() + 2000);
  }

  async fetch(request) {
    await this.pronto;
    if (request && new URL(request.url).pathname === "/snapshot") {
      return new Response(JSON.stringify((await this.state.storage.get("snapshot")) || null), { headers: { "Content-Type": "application/json" } });
    }
    return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json" } });
  }

  async alarm() {
    try {
      let anterior = await this.state.storage.get("snapshot");
      if (!anterior && this.env.SAUDE_KV) { try { anterior = JSON.parse(await this.env.SAUDE_KV.get("mercado_snapshot") || "null"); } catch { anterior = null; } }
      await coletarTodoMercado(this.env, anterior || null, (reg) => this.state.storage.put("snapshot", reg));
    } catch (e) {
      console.error("[Mercado DO] erro na coleta, será tentado de novo no próximo ciclo:", e.message);
    }
    // Intervalo subiu de 5min para 10min em 2026-10-15 (auditoria KV):
    // preços de commodities não mudam mais de uma vez por minuto, e 10min
    // reduz de ~288 para ~144 writes/dia sem impacto perceptível na UX
    // (o threshold de "fresco" do mercado é de vários minutos).
    await this.state.storage.setAlarm(Date.now() + 10 * 60000);
  }
}

async function garantirMercadoPollerAtivo(env) {
  try {
    if (!env.MERCADO_DO) return;
    const id = env.MERCADO_DO.idFromName("global");
    const stub = env.MERCADO_DO.get(id);
    await stub.fetch("https://mercado-poller.interno/ping");
  } catch { /* nunca derruba a requisição principal por causa disso */ }
}

// Item 60/41 da missão: health interno do mercado, nunca com segredo.
async function avaliarSaudeMercado(env) {
  const snapshot = await obterSnapshotMercadoDoKV(env);
  const agora = Date.now();
  const proximoFetch = new Date(Math.ceil(agora / 300000) * 300000).toISOString();

  if (!snapshot) {
    return {
      habilitado: true, provider: "Yahoo Finance (chart API pública)",
      tickers_monitorados: MERCADO_MACRO.length + MERCADO_EMPRESAS.filter(e => e.ticker).length,
      last_fetch: null, last_success: null, last_error: null,
      fresh_quotes: 0, stale_quotes: 0, market_status: "unavailable", next_fetch: proximoFetch,
      observacao: "Poller de mercado ainda não rodou nesta implantação."
    };
  }

  const todos = [...snapshot.macro, ...snapshot.empresas.filter(e => !e.sem_cotacao)];
  const idadeMs = agora - new Date(snapshot.atualizado_em).getTime();
  const fresh = todos.filter(t => t.ok).length;
  const comErro = todos.filter(t => t.ok === false);

  return {
    habilitado: true,
    provider: "Yahoo Finance (chart API pública)",
    tickers_monitorados: todos.length,
    last_fetch: snapshot.atualizado_em,
    last_success: fresh > 0 ? snapshot.atualizado_em : null,
    last_error: comErro.length ? comErro[0].erro : null,
    fresh_quotes: fresh,
    stale_quotes: comErro.length,
    market_status: idadeMs <= MERCADO_FRESCOR_OK_MS ? "healthy" : "stale",
    next_fetch: proximoFetch
  };
}

/* =========================================================================
   TELEGRAM | RADAR OFFSHORE — ativado em 2026-09-16
   =========================================================================
   Código-fonte canônico, testado (55 testes, node telegram-integration/
   telegramPublisher.test.mjs) e documentado em detalhe:
   telegram-integration/telegramPublisher.js — MANTENHA OS DOIS EM SINCRONIA.
   Este bloco é uma cópia inline (Workers deste projeto são sempre um
   arquivo só — mesmo padrão já usado pro resto do collector).

   Segurança:
   - TELEGRAM_BOT_TOKEN/TELEGRAM_CHANNEL_ID são secrets do Worker (`wrangler
     secret put`), nunca aparecem em código, log ou resposta HTTP.
   - Publica só se as duas condições forem verdadeiras: os dois secrets
     existirem E env.TELEGRAM_DRY_RUN === "false".
   - Falha do Telegram NUNCA derruba o collector: todo o fluxo abaixo (
     executarRadarTelegram) é chamado dentro de try/catch próprio e nunca
     lança pra fora — ver chamada em scheduled().
   - Sem conseguir ler o histórico de já-publicados (ex.: a tabela
     telegram_posts ainda não existe), o radar SE RECUSA a enviar nesta
     execução, em vez de assumir "histórico vazio" e arriscar reenviar o
     mesmo artigo a cada cron (fail-safe).
========================================================================= */

// Corte de ativação: só considera artigos publicados DEPOIS deste instante
// exato (quando este código foi ativado em produção). Evita publicar
// qualquer backlog histórico — inclusive a matéria Petrobras/Sempra já
// usada no teste manual (2026-09-15), que é anterior a este horário e por
// isso nunca pode ser reconsiderada por este mecanismo.
const TELEGRAM_ATIVADO_EM = "2026-09-16T01:07:16Z";

const CATEGORIAS_TELEGRAM = [
  { nome: "PETROBRAS", palavras: ["petrobras"] },
  {
    nome: "OFFSHORE",
    palavras: [
      "offshore", "fpso", "navio-plataforma", "plataforma", "sonda",
      "pré-sal", "pre-sal", "subsea", "perfuração", "perfuracao",
      "águas profundas", "aguas profundas", "margem equatorial"
    ]
  },
  {
    nome: "PETRÓLEO & GÁS",
    palavras: [
      "petróleo", "petroleo", "gás natural", "gas natural", "exploração",
      "exploracao", "bacia", "poço", "poco", "hidrocarbonetos"
    ]
  },
  {
    nome: "COMBUSTÍVEIS",
    palavras: [
      "combustível", "combustivel", "combustíveis", "combustiveis",
      "gasolina", "diesel", "etanol", "glp", "qav", "refino", "refinaria",
      "posto de combustível", "posto de combustivel"
    ]
  },
  {
    nome: "ENERGIA",
    palavras: [
      "energia", "eólica", "eolica", "transição energética",
      "transicao energetica", "hidrogênio", "hidrogenio", "biocombustível",
      "biocombustivel", "matriz energética", "matriz energetica"
    ]
  },
  {
    nome: "MERCADO",
    palavras: [
      "royalties", "participação especial", "participacao especial",
      "leilão", "leilao", "concessão", "concessao", "licitação",
      "licitacao", "brent", "wti", "opep"
    ]
  },
  {
    nome: "CARREIRAS",
    palavras: ["vaga", "vagas", "currículo", "curriculo", "emprego offshore", "carreira offshore"]
  },
  {
    nome: "EMPRESAS",
    palavras: ["fusão", "fusao", "aquisição", "aquisicao", "joint venture"]
  }
];

function detectarCategoriaTelegram(artigo) {
  const texto = ((artigo.title || "") + " " + (artigo.summary || "")).toLowerCase();
  for (const cat of CATEGORIAS_TELEGRAM) {
    if (cat.palavras.some((p) => texto.includes(p))) return cat.nome;
  }
  return null;
}

const PALAVRAS_EXCLUSAO_RADAR = [
  "pauta da reunião", "pauta da reuniao", "ata da reunião", "ata da reuniao",
  "aviso de pauta", "inscrições para participação virtual",
  "inscricoes para participacao virtual", "vem aí o", "vem ai o",
  "convite para",
  "audiência pública", "audiencia publica", "consulta pública",
  "consulta publica",
  "cerimônia", "cerimonia",
  "visita técnica", "visita tecnica", "protocolo de intenções",
  "protocolo de intencoes",
  "cooperaportos",
  "reunião ordinária", "reuniao ordinaria", "reunião participativa",
  "reuniao participativa"
];

const PONTUACAO_ALTA_TELEGRAM = [
  "descoberta", "recorde", "maior da história", "maior da historia",
  "contrato de longo prazo", "novo campo", "entra em operação",
  "entra em operacao", "início de produção", "inicio de producao",
  "investimento", "bilhão", "bilhões", "bilhao", "bilhoes",
  "acidente", "explosão", "explosao", "vazamento", "incidente confirmado",
  "greve", "sanção", "sancao", "sanções", "sancoes", "opep",
  "corte de produção", "corte de producao", "aprovação", "aprovacao",
  "aprovada", "aprovado", "mudança regulatória", "mudanca regulatoria",
  "nova resolução", "nova resolucao", "fusão", "fusao", "aquisição",
  "aquisicao",
  "reajuste", "reajusta", "alta do preço", "alta do preco",
  "queda do preço", "queda do preco", "aumento do preço",
  "aumento do preco", "redução do preço", "reducao do preco",
  "novo preço dos combustíveis", "novo preco dos combustiveis",
  "desabastecimento", "risco de desabastecimento", "racionamento",
  "mudança na política de preços", "mudanca na politica de precos"
];

const PONTUACAO_NORMAL_TELEGRAM = [
  "leilão", "leilao", "arremata", "petrobras", "fpso", "plataforma",
  "sonda", "pré-sal", "pre-sal", "produção", "producao", "exploração",
  "exploracao", "combustível", "combustivel", "combustíveis",
  "combustiveis", "gasolina", "diesel", "brent", "wti", "porto", "portos",
  "subsea", "perfuração", "perfuracao", "energia", "tecnologia offshore",
  "transição energética", "transicao energetica", "currículo",
  "curriculo", "carreira offshore", "royalties", "concessão", "concessao",
  // Auditoria 2026-09-27 (canal 30h+ mudo com notícia offshore boa no
  // site): o vocabulário de pontuação NÃO tinha "offshore", "bacia" nem
  // "gás natural" — "Karoon busca parceiros para exploração na Bacia de
  // Santos" pontuava só 4 (exploração) e nunca chegava ao limiar 8. São
  // completações de vocabulário baseadas em evidência, NÃO redução de
  // limiar (continua 8 = 2 termos normais ou 1 de alto valor). Este
  // matcher usa includes() (substring), então só entram termos que não
  // são substring de palavra comum em português — nomes curtos de
  // empresa (prio/eni) ficam FORA daqui de propósito.
  "offshore", "bacia", "gás natural", "gas natural"
];

const LIMIAR_MINIMO_ELEGIVEL_TELEGRAM = 8;
const LIMIAR_SLOT_TELEGRAM = 12;
const LIMIAR_BREAKING_TELEGRAM = 22;
const LIMIAR_PRIORIDADE_MUITO_ALTA_TELEGRAM = LIMIAR_BREAKING_TELEGRAM;
const LIMIAR_QUINTO_POST_EXCECIONAL_TELEGRAM = LIMIAR_SLOT_TELEGRAM;

function avaliarElegibilidadeTelegram(artigo) {
  const titulo = (artigo.title || "").toLowerCase();
  const resumo = (artigo.summary || "").toLowerCase();
  const texto = titulo + " " + resumo;
  const categoria = detectarCategoriaTelegram(artigo);

  const excluido = PALAVRAS_EXCLUSAO_RADAR.find((p) => texto.includes(p));
  if (excluido) {
    return { elegivel: false, motivo: `excluído por conteúdo de baixo valor editorial ("${excluido}")`, pontuacao: 0, categoria };
  }

  let pontuacao = 0;
  for (const p of PONTUACAO_ALTA_TELEGRAM) if (texto.includes(p)) pontuacao += 10;
  for (const p of PONTUACAO_NORMAL_TELEGRAM) if (texto.includes(p)) pontuacao += 4;

  if (pontuacao < LIMIAR_MINIMO_ELEGIVEL_TELEGRAM) {
    return { elegivel: false, motivo: `pontuação ${pontuacao} abaixo do limiar mínimo (${LIMIAR_MINIMO_ELEGIVEL_TELEGRAM})`, pontuacao, categoria };
  }

  return {
    elegivel: true,
    motivo: "pontuação suficiente",
    pontuacao,
    categoria,
    prioridadeMuitoAlta: pontuacao >= LIMIAR_PRIORIDADE_MUITO_ALTA_TELEGRAM
  };
}

function verificarDuplicidadeTelegram(artigo, idsJaPublicados) {
  return { duplicado: (idsJaPublicados || []).includes(artigo.id) };
}

const RESUMOS_GENERICOS_CONHECIDOS_TELEGRAM = [
  "Informação publicada pela Agência Petrobras sobre atividades e projetos do setor de energia, petróleo e gás.",
  "Informação publicada pela Agência Nacional do Petróleo, Gás Natural e Biocombustíveis sobre o setor de petróleo e gás."
];

function ehResumoGenericoTelegram(resumo) {
  const t = limparEspacosTelegram(resumo);
  if (!t) return true;
  if (RESUMOS_GENERICOS_CONHECIDOS_TELEGRAM.includes(t)) return true;
  // "publicada pela Agência ..." (ANP/Petrobras, frase fixa antiga) e
  // "publicada por <fonte>." (fallback genérico novo, 2026-09-18 — ver
  // lerNoticia) são os dois formatos de resumo-de-emergência que o
  // coletor usa quando a matéria não tinha meta description própria.
  return /^Informação publicada (pela Agência|por)\b/i.test(t);
}

const MARCADORES_RUIDO_CONTEUDO_TELEGRAM = [
  "queryselector", "addeventlistener", "classlist", "aria-expanded",
  "aria-label", "fragmentelement", "getattribute", "settimeout",
  "cursor:pointer", "display-none", "faça uma busca", "página inicial",
  "share facebook", "share twitter", "copiar texto", "menu-dropdown",
  "submenuitens", "portlet-body", "const ", "=>", "send e-mail",
  "uso deste material é autorizado apenas para fins editoriais"
];

function pareceRuidoDeCodigoOuMenuTelegram(bloco) {
  const t = bloco.toLowerCase();
  if (MARCADORES_RUIDO_CONTEUDO_TELEGRAM.some((m) => t.includes(m))) return true;
  const simbolos = (bloco.match(/[{}();=]/g) || []).length;
  return simbolos / bloco.length > 0.03;
}

function extrairResumoFactualTelegram(content) {
  if (!content) return null;
  const blocos = String(content).split(/\n{2,}/).map((b) => limparEspacosTelegram(b)).filter(Boolean);

  let blocoAnterior = "";
  for (const bloco of blocos) {
    let candidato = bloco;
    if (blocoAnterior && candidato.startsWith(blocoAnterior)) {
      candidato = candidato.slice(blocoAnterior.length).trim();
    }
    blocoAnterior = bloco;

    if (candidato.length < 60) continue;
    if (pareceRuidoDeCodigoOuMenuTelegram(candidato)) continue;

    const frases = candidato.match(/[^.!?]+[.!?]+/g);
    if (!frases) continue;

    let resumo = frases.slice(0, 2).join(" ").trim();
    if (resumo.length > 280) resumo = frases.slice(0, 1).join(" ").trim();
    if (resumo.length >= 40) return resumo;
  }
  return null;
}

function obterResumoSeguroTelegram(artigo) {
  // Fonte única de fatos (P0 03/11): matéria OWNews → o Buddy, que passou pela barreira de
  // fidelidade. O "summary" é o lead cru da fonte (ANP 03/11: "223.980 m³/d" no lead, 223,98 milhões
  // no texto) e o corpo pode ter sido corrigido depois — nunca reinterpretar a fonte de novo.
  if (artigo.buddy_source === MATERIA_OWNEWS && artigo.buddy_summary) {
    const b = limparEspacosTelegram(artigo.buddy_summary);
    const fr = b.match(/[^.!?]+[.!?]+/g) || [b];
    let r = fr[0].trim();
    for (const f of fr.slice(1)) { if ((r + ' ' + f.trim()).length > 280) break; r += ' ' + f.trim(); }
    if (r.length >= 40) return { resumo: r, fonte: "buddy" };
  }
  const summary = limparEspacosTelegram(artigo.summary || "");
  if (summary && !ehResumoGenericoTelegram(summary)) {
    return { resumo: summary.slice(0, 220), fonte: "summary" };
  }
  const extraido = extrairResumoFactualTelegram(artigo.content);
  if (extraido) {
    return { resumo: extraido.slice(0, 280), fonte: "conteudo_extraido" };
  }
  return { resumo: null, fonte: "indisponivel" };
}

function limparEspacosTelegram(t) {
  return String(t || "")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .trim();
}

function escaparHtmlTelegram(texto) {
  return String(texto || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const TAMANHO_MAX_LEGENDA_FOTO_TELEGRAM = 1024;
const TAMANHO_MAX_MENSAGEM_TEXTO_TELEGRAM = 4096;

function formatarPostTelegram(artigo, urlCanonica, opts) {
  const categoria = (opts && opts.categoria) || detectarCategoriaTelegram(artigo);
  const titulo = escaparHtmlTelegram(limparEspacosTelegram(artigo.title || ""));
  const { resumo } = (opts && opts.semResumo) ? { resumo: null } : obterResumoSeguroTelegram(artigo);
  const linhaCategoria = categoria ? `${escaparHtmlTelegram(categoria)}\n\n` : "";
  const linhaLink = `Leia no OWNews →\n${urlCanonica}`;

  let texto = resumo
    ? `${linhaCategoria}<b>${titulo}</b>\n\n${escaparHtmlTelegram(resumo)}\n\n${linhaLink}`
    : `${linhaCategoria}<b>${titulo}</b>\n\n${linhaLink}`;

  if (texto.length > TAMANHO_MAX_MENSAGEM_TEXTO_TELEGRAM) {
    const semResumo = `${linhaCategoria}<b>${titulo}</b>\n\n${linhaLink}`;
    texto = semResumo.length <= TAMANHO_MAX_MENSAGEM_TEXTO_TELEGRAM ? semResumo : semResumo.slice(0, TAMANHO_MAX_MENSAGEM_TEXTO_TELEGRAM);
  }
  return texto;
}

const PADROES_IMAGEM_INVALIDA_TELEGRAM = [
  /placeholder/i,
  /default/i,
  /favicon/i,
  /\bsprite\b/i,
  /\bicon\b/i,
  /\blogo\b/i,
  /_layouts\/\d+\/images\//i,
  /spcommon\.png/i
];

function imagemEditorialValidaTelegram(url) {
  if (!url) return false;
  return !PADROES_IMAGEM_INVALIDA_TELEGRAM.some((re) => re.test(url));
}

function verificarUrlOwnewsTelegram(urlCanonica) {
  try {
    const u = new URL(urlCanonica);
    if (u.protocol !== "https:") return { valida: false, motivo: "URL não é https" };
    if (u.hostname !== "ownews.com.br") return { valida: false, motivo: `host inesperado: ${u.hostname}` };
    if (u.pathname !== "/noticia") return { valida: false, motivo: `caminho inesperado: ${u.pathname}` };
    if (!u.searchParams.get("id")) return { valida: false, motivo: "sem parâmetro id" };
    return { valida: true };
  } catch {
    return { valida: false, motivo: "URL malformada" };
  }
}

/* Corrigido em 2026-09-19 (Missão Contínua — Central Offshore): as últimas
   notícias publicadas no @ownewsradar usaram a MESMA imagem — causa raiz
   comum com o bug da Home (ver imagemPareceBannerRepetidoDaFonte): várias
   matérias seguidas do PetroNotícias reaproveitando o banner do site como
   image_url. Aqui a defesa é específica do Telegram: antes de mandar
   sendPhoto, olha as últimas publicações reais do canal (telegram_posts,
   join com articles) e, se a MESMA image_url já foi usada recentemente,
   publica como texto desta vez em vez de repetir a foto — nunca inventa
   imagem alternativa, só admite "essa foto já apareceu, manda sem foto".
   Falha de leitura (rede/RLS/schema) nunca bloqueia o envio: retorna false
   e o fluxo segue como se não houvesse repetição (mesma regra de sempre —
   este checkpoint só pode SER MAIS restritivo, nunca travar o canal). */
async function imagemFoiUsadaRecentementeNoTelegram(env, imageUrl) {
  if (!imageUrl) return false;
  try {
    const resp = await fetch(
      `${env.SUPABASE_URL}/rest/v1/telegram_posts?select=article_id,articles!inner(image_url)&status=eq.published&tipo_envio=eq.foto&order=published_at.desc&limit=5`,
      { headers: supabaseHeaders(env) }
    );
    if (!resp.ok) return false;
    const linhas = await resp.json();
    return linhas.some((l) => l.articles && l.articles.image_url === imageUrl);
  } catch {
    return false;
  }
}

async function prepararEnvioTelegram(env, artigo, urlCanonica) {
  const categoria = detectarCategoriaTelegram(artigo);
  const texto = formatarPostTelegram(artigo, urlCanonica, { categoria });
  const imagemUtilizavel =
    imagemEditorialValidaTelegram(artigo.image_url) &&
    !(await imagemFoiUsadaRecentementeNoTelegram(env, artigo.image_url));

  if (imagemUtilizavel) {
    let legenda = texto;
    if (legenda.length > TAMANHO_MAX_LEGENDA_FOTO_TELEGRAM) {
      legenda = formatarPostTelegram(artigo, urlCanonica, { categoria, semResumo: true }).slice(0, TAMANHO_MAX_LEGENDA_FOTO_TELEGRAM);
    }
    return { tipo: "foto", imagemUrl: artigo.image_url, legenda, categoria };
  }
  return { tipo: "texto", texto, categoria };
}

const TIMEOUT_MS_TELEGRAM = 10000;

async function fetchComTimeoutTelegram(url, opcoes) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS_TELEGRAM);
  try {
    return await fetch(url, { ...opcoes, signal: controller.signal });
  } catch (erro) {
    if (erro.name === "AbortError") {
      throw new Error(`Timeout (${TIMEOUT_MS_TELEGRAM}ms) chamando a API do Telegram`);
    }
    throw erro;
  } finally {
    clearTimeout(timer);
  }
}

async function interpretarRespostaTelegramApi(resposta, contexto) {
  // Corrigido em 2026-09-17 (auditoria operacional Telegram): esta função
  // só checava resposta.ok (status HTTP). A API do Telegram costuma
  // responder HTTP 200 MESMO QUANDO A OPERAÇÃO FALHOU (ex.: bot removido
  // do canal, sem permissão para postar, chat_id errado) — o corpo vem
  // como {"ok": false, "error_code": ..., "description": "..."}. Sem
  // checar o campo "ok" do JSON, um envio que nunca chegou ao canal real
  // era registrado como sucesso (mesmo bug suspeito de causar o canal
  // "parar de receber" silenciosamente sem nenhum erro visível). Agora o
  // corpo é sempre lido e o campo "ok" do Telegram é a fonte da verdade,
  // não o status HTTP.
  if (resposta.status === 429) {
    let retryAfter;
    try {
      const corpo = await resposta.json();
      retryAfter = corpo?.parameters?.retry_after;
    } catch {
      /* segue sem retry_after */
    }
    const erro = new Error(`Telegram (${contexto}): rate limit (429)${retryAfter ? `, retry_after=${retryAfter}s` : ""}`);
    erro.tipo = "rate_limit";
    erro.retryAfter = retryAfter;
    throw erro;
  }

  if (resposta.status >= 500) {
    const erro = new Error(`Telegram (${contexto}): erro do lado do Telegram (HTTP ${resposta.status})`);
    erro.tipo = "erro_servidor_telegram";
    throw erro;
  }

  let dados;
  try {
    dados = await resposta.json();
  } catch (erroParse) {
    const erro = new Error(`Telegram (${contexto}): resposta HTTP ${resposta.status} sem corpo JSON válido`);
    erro.tipo = "erro_cliente";
    throw erro;
  }

  if (dados && dados.ok === true) return dados;

  // resposta.ok (HTTP) pode ser true aqui mesmo com dados.ok === false —
  // é exatamente esse caso que este fix existe para pegar.
  const descricao = dados && dados.description ? dados.description : `HTTP ${resposta.status}, corpo sem "description"`;
  const codigo = dados && dados.error_code;
  const erro = new Error(`Telegram (${contexto}) recusou o envio: ${descricao}${codigo ? ` (error_code ${codigo})` : ""}`);
  erro.tipo = codigo === 403 ? "sem_permissao_no_canal" : "erro_cliente";
  erro.telegramErrorCode = codigo;
  throw erro;
}

function extrairCamposSegurosTelegram(dados) {
  const messageId = dados?.result?.message_id;
  // Defesa em profundidade (auditoria 2026-09-17): a essa altura
  // interpretarRespostaTelegramApi já garantiu dados.ok===true, então
  // message_id deveria sempre existir — mas nunca reportar "enviado" sem
  // essa prova concreta, pra não repetir a mesma classe de bug de novo se
  // o formato da resposta do Telegram mudar no futuro.
  if (!messageId) {
    throw new Error("Telegram respondeu ok=true mas sem result.message_id — tratando como falha, não como sucesso.");
  }
  return {
    messageId,
    chat: dados?.result?.chat
      ? { id: dados.result.chat.id, title: dados.result.chat.title, username: dados.result.chat.username }
      : undefined
  };
}

async function publicarTelegram(payload, env, logger) {
  const log = logger || console;
  const dryRun = env.TELEGRAM_DRY_RUN !== "false";

  if (dryRun) {
    log.info?.("[TELEGRAM DRY_RUN] Nenhum envio real feito.", {
      tipo: payload.tipo,
      tamanhoTexto: (payload.texto || payload.legenda || "").length,
      temImagem: payload.tipo === "foto"
    });
    return { ok: true, dryRun: true, enviado: false };
  }

  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHANNEL_ID) {
    throw new Error("Telegram não configurado: faltam TELEGRAM_BOT_TOKEN e/ou TELEGRAM_CHANNEL_ID. Nenhuma mensagem foi enviada.");
  }

  const base = `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}`;

  if (payload.tipo === "foto") {
    return fetchComFallbackTelegram(base, payload, env);
  }

  const resposta = await fetchComTimeoutTelegram(`${base}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHANNEL_ID, text: payload.texto, parse_mode: "HTML" })
  });
  const dados = await interpretarRespostaTelegramApi(resposta, "sendMessage");
  return { ok: true, dryRun: false, enviado: true, tipo: "texto", ...extrairCamposSegurosTelegram(dados) };
}

async function fetchComFallbackTelegram(base, payload, env) {
  try {
    const resposta = await fetchComTimeoutTelegram(`${base}/sendPhoto`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: env.TELEGRAM_CHANNEL_ID,
        photo: payload.imagemUrl,
        caption: payload.legenda,
        parse_mode: "HTML"
      })
    });
    const dados = await interpretarRespostaTelegramApi(resposta, "sendPhoto");
    return { ok: true, dryRun: false, enviado: true, tipo: "foto", ...extrairCamposSegurosTelegram(dados) };
  } catch (erroFoto) {
    if (erroFoto.tipo === "rate_limit" || erroFoto.tipo === "erro_servidor_telegram") {
      throw erroFoto;
    }
    const resposta = await fetchComTimeoutTelegram(`${base}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: env.TELEGRAM_CHANNEL_ID, text: payload.legenda, parse_mode: "HTML" })
    });
    const dados = await interpretarRespostaTelegramApi(resposta, "sendMessage (fallback de foto)");
    return {
      ok: true, dryRun: false, enviado: true, tipo: "texto",
      fallbackDeFoto: true, motivoFallback: erroFoto.message,
      ...extrairCamposSegurosTelegram(dados)
    };
  }
}

// Curadoria 2 Notícias/Dia — Missão 2026-10-08
// Antes: até 4 notícias/dia com intervalo de 2h, qualquer horário.
// Agora: 2 slots fixos (08:50 e 17:50 BRT) + breaking sob limiar elevado.
const LIMITE_NOTICIAS_POR_DIA_TELEGRAM = 2;
const LIMITE_BREAKING_POR_DIA_TELEGRAM = 1;
const ESPACO_MINIMO_BREAKING_SLOT_MS = 45 * 60000;
// Aliases retrocompat. para dry-run do status endpoint.
const LIMITE_NORMAL_POR_DIA_TELEGRAM = LIMITE_NOTICIAS_POR_DIA_TELEGRAM;
const LIMITE_EXCEPCIONAL_POR_DIA_TELEGRAM = LIMITE_NOTICIAS_POR_DIA_TELEGRAM;
const INTERVALO_MINIMO_MS_TELEGRAM = 8 * 60 * 60 * 1000;

// Brasil não observa horário de verão desde 2019 — deslocamento fixo de
// -3h é seguro (sem depender de Intl/timezone database) pra calcular o
// "dia" em BRT dentro do Workers runtime.
const OFFSET_BRT_MS = 3 * 3600000;

function inicioDoDiaBrtMs(agora) {
  const brt = new Date(agora - OFFSET_BRT_MS);
  return Date.UTC(brt.getUTCFullYear(), brt.getUTCMonth(), brt.getUTCDate()) + OFFSET_BRT_MS;
}

// Slots de notícias BRT — Curadoria 2 Notícias/Dia (2026-10-08).
// Janela de aceitação: -10min (latência de alarm/cron) a +30min (retentativa).
const SLOTS_NOTICIAS_TELEGRAM = [
  { nome: "manha", horaAlvoBRT: 8, minAlvoBRT: 50, kvKey: "telegram_slot_manha_dia" },
  { nome: "tarde", horaAlvoBRT: 17, minAlvoBRT: 50, kvKey: "telegram_slot_tarde_dia" },
];
const JANELA_SLOT_ANTES_MIN = 10;
const JANELA_SLOT_APOS_MIN = 30;

function detectarSlotAtivo(agora) {
  const brt = new Date(agora - OFFSET_BRT_MS);
  const totalMin = brt.getUTCHours() * 60 + brt.getUTCMinutes();
  for (const s of SLOTS_NOTICIAS_TELEGRAM) {
    const alvo = s.horaAlvoBRT * 60 + s.minAlvoBRT;
    if (totalMin >= alvo - JANELA_SLOT_ANTES_MIN && totalMin <= alvo + JANELA_SLOT_APOS_MIN) return s;
  }
  return null;
}

function computarEstadoEnviosTelegram(historicoPublicados, agora) {
  // Corrigido em 2026-09-18 (Missão Mestre, garantia mínima diária das
  // 12:00 BRT): "dia" agora é o dia calendário em BRT, não em UTC. Com
  // UTC, enviadosHoje zerava às 21:00 BRT (00:00 UTC) — 3h antes do fim do
  // dia real em Brasília —, o que bagunçava silenciosamente a contagem
  // usada tanto pelo limite diário quanto pela garantia das 12:00 BRT.
  const inicioDoDiaMs = inicioDoDiaBrtMs(agora);

  const doDia = (historicoPublicados || []).filter((h) => new Date(h.published_at).getTime() >= inicioDoDiaMs);
  const ultimo = (historicoPublicados || [])
    .slice()
    .sort((a, b) => new Date(b.published_at) - new Date(a.published_at))[0];

  return {
    enviadosHoje: doDia.length,
    ultimoEnvioEm: ultimo ? new Date(ultimo.published_at).getTime() : null,
    jaFurouIntervaloHoje: doDia.some((h) => h.furou_intervalo === true)
  };
}

// Garantia mínima diária (Missão Mestre, 2026-09-18, seção "Telegram — 1
// publicação garantida por dia"): 12:00 BRT é um MÍNIMO, não um teto — só
// registra se a garantia foi cumprida ou por que não (nunca força um
// candidato abaixo do limiar editorial (score >= 8) só pra bater a cota;
// "nenhum candidato elegível hoje" é um motivo honesto, não um erro).
function contarElegiveisSlotTelegram(resultados) {
  return (resultados || []).filter(
    (r) => r.status !== "ja_publicado" && r.status !== "descartado_editorial" && (r.pontuacao || 0) >= LIMIAR_SLOT_TELEGRAM
  ).length;
}
function avaliarGarantiaMeioDiaTelegram(estado, agora, candidatosElegiveisHoje) {
  // Curadoria 2 Notícias/Dia: o slot da manhã (08:50 BRT) é o marco mínimo.
  // Janela da manhã termina às 09:20 BRT (08:50 + 30min de tolerância).
  const brt = new Date(agora - OFFSET_BRT_MS);
  const totalMin = brt.getUTCHours() * 60 + brt.getUTCMinutes();
  const passouJanelaManha = totalMin > (9 * 60 + 20);

  if (estado.enviadosHoje > 0) {
    return { horarioAlvoBrt: "08:50", cumprida: true, motivo: "pelo menos 1 notícia já foi para o canal hoje (BRT)" };
  }
  if (!passouJanelaManha) {
    return { horarioAlvoBrt: "08:50", cumprida: null, motivo: "janela da manhã ainda não encerrou (08:50 BRT ± tolerância)" };
  }
  if (candidatosElegiveisHoje > 0) {
    return { horarioAlvoBrt: "08:50", cumprida: false, motivo: `havia candidato elegível (score >= ${LIMIAR_SLOT_TELEGRAM}), mas janela da manhã passou sem publicação` };
  }
  return { horarioAlvoBrt: "08:50", cumprida: false, motivo: `slot da manhã pulado — nenhum candidato com score >= ${LIMIAR_SLOT_TELEGRAM}` };
}

function avaliarJanelaDeEnvioTelegram(estado, agora, candidato, opcoes = {}) {
  // Modo curadoria: janela gerida externamente (slot/breaking) — bypass dos checks de frequência.
  if (opcoes.modoCuradoria) {
    return { permitido: true, motivo: `aprovado pelo orquestrador de curadoria (${opcoes.tipoSlot || "slot"})`, furouIntervalo: false };
  }
  // Caminho legado — usado pelo dry-run do /api/telegram-status.
  if (estado.enviadosHoje >= LIMITE_EXCEPCIONAL_POR_DIA_TELEGRAM) {
    return { permitido: false, motivo: `limite diário (${LIMITE_EXCEPCIONAL_POR_DIA_TELEGRAM}) já atingido` };
  }
  if (estado.enviadosHoje >= LIMITE_NORMAL_POR_DIA_TELEGRAM) {
    if (candidato.pontuacao < LIMIAR_QUINTO_POST_EXCECIONAL_TELEGRAM) {
      return { permitido: false, motivo: `limite diário (${LIMITE_NORMAL_POR_DIA_TELEGRAM}) atingido e notícia abaixo do limiar de slot (${candidato.pontuacao} < ${LIMIAR_QUINTO_POST_EXCECIONAL_TELEGRAM})` };
    }
  }
  if (estado.ultimoEnvioEm !== null) {
    const desdeUltimo = agora - estado.ultimoEnvioEm;
    if (desdeUltimo < INTERVALO_MINIMO_MS_TELEGRAM) {
      if (candidato.prioridadeMuitoAlta && !estado.jaFurouIntervaloHoje) {
        return { permitido: true, motivo: "prioridade muito alta — furou o intervalo (1x/dia)", furouIntervalo: true };
      }
      const minutosFaltando = Math.ceil((INTERVALO_MINIMO_MS_TELEGRAM - desdeUltimo) / 60000);
      return { permitido: false, motivo: `intervalo entre slots ainda não passou (faltam ~${minutosFaltando}min)` };
    }
  }
  return { permitido: true, motivo: "dentro dos limites de frequência", furouIntervalo: false };
}

// 24h (era 48h): slot de notícia não publica matéria de ontem só para
// cumprir horário (Live Newsroom 2026-10-20).
const LIMITE_IDADE_CANDIDATO_HORAS_TELEGRAM = 24;

async function processarArtigosParaTelegram(artigos, historicoPublicados, urlBase, env, logger, agora, opcoes = {}) {
  const momento = agora || Date.now();
  const idsJaPublicados = (historicoPublicados || []).map((h) => h.article_id);
  const estado = computarEstadoEnviosTelegram(historicoPublicados, momento);

  const resultados = [];
  const candidatos = [];

  for (const artigo of artigos) {
    const dup = verificarDuplicidadeTelegram(artigo, idsJaPublicados);
    if (dup.duplicado) {
      resultados.push({ articleId: artigo.id, status: "ja_publicado", motivo: "já publicado" });
      continue;
    }

    const elegibilidade = avaliarElegibilidadeTelegram(artigo);
    if (!elegibilidade.elegivel) {
      resultados.push({ articleId: artigo.id, status: "descartado_editorial", motivo: elegibilidade.motivo, pontuacao: elegibilidade.pontuacao, categoria: elegibilidade.categoria });
      continue;
    }

    const idadeHoras = (momento - new Date(artigo.published_at).getTime()) / 3600000;
    if (Number.isFinite(idadeHoras) && idadeHoras > LIMITE_IDADE_CANDIDATO_HORAS_TELEGRAM) {
      resultados.push({
        articleId: artigo.id,
        status: "expirado",
        motivo: `elegível (score ${elegibilidade.pontuacao}) mas expirado — mais de ${LIMITE_IDADE_CANDIDATO_HORAS_TELEGRAM}h na fila sem ser enviado`,
        pontuacao: elegibilidade.pontuacao,
        categoria: elegibilidade.categoria
      });
      continue;
    }

    candidatos.push({ artigo, ...elegibilidade });
  }

  candidatos.sort((a, b) => (b.pontuacao || 0) - (a.pontuacao || 0));

  let enviadosNestaExecucao = 0;
  let jaFurouNestaExecucao = estado.jaFurouIntervaloHoje;
  let ultimoEnvioNestaExecucao = estado.ultimoEnvioEm;

  for (const candidato of candidatos) {
    const { artigo, pontuacao, categoria, prioridadeMuitoAlta } = candidato;
    const estadoAtual = {
      enviadosHoje: estado.enviadosHoje + enviadosNestaExecucao,
      ultimoEnvioEm: ultimoEnvioNestaExecucao,
      jaFurouIntervaloHoje: jaFurouNestaExecucao
    };
    const janela = avaliarJanelaDeEnvioTelegram(estadoAtual, momento, { pontuacao, prioridadeMuitoAlta }, opcoes);

    if (!janela.permitido) {
      resultados.push({ articleId: artigo.id, status: "aguardando_intervalo", motivo: janela.motivo, pontuacao, categoria });
      continue;
    }

    const urlCanonica = `${urlBase}/noticia?id=${encodeURIComponent(artigo.id)}`;
    const urlCheck = verificarUrlOwnewsTelegram(urlCanonica);
    if (!urlCheck.valida) {
      resultados.push({ articleId: artigo.id, status: "erro", motivo: `URL de destino inválida: ${urlCheck.motivo}`, pontuacao, categoria });
      continue;
    }

    const payload = await prepararEnvioTelegram(env, artigo, urlCanonica);
    try {
      const envio = await publicarTelegram(payload, env, logger);
      resultados.push({
        articleId: artigo.id,
        status: envio.dryRun ? "dry_run" : "publicado",
        pontuacao,
        categoria,
        furouIntervalo: !!janela.furouIntervalo,
        telegramMessageId: envio.messageId,
        payload: envio.dryRun ? payload : undefined
      });
      enviadosNestaExecucao++;
      ultimoEnvioNestaExecucao = momento;
      if (janela.furouIntervalo) jaFurouNestaExecucao = true;
    } catch (erro) {
      resultados.push({ articleId: artigo.id, status: "erro", motivo: erro.message, tipoErro: erro.tipo || "desconhecido", pontuacao, categoria });
    }
  }

  return resultados;
}

/* ---------- Ligação com o Supabase (só esta parte não existe no módulo
   standalone testado — é a parte de I/O que o orquestrador acima nunca
   faz sozinho, por design). ---------- */

async function buscarHistoricoTelegramPublicados(env) {
  try {
    const resp = await fetch(
      `${env.SUPABASE_URL}/rest/v1/telegram_posts?select=article_id,published_at,furou_intervalo&status=eq.published`,
      { headers: supabaseHeaders(env) }
    );
    if (!resp.ok) {
      return { ok: false, motivo: `Supabase respondeu HTTP ${resp.status} (a tabela telegram_posts existe e a migration foi aplicada?)` };
    }
    return { ok: true, historico: await resp.json() };
  } catch (erro) {
    return { ok: false, motivo: erro.message };
  }
}

async function buscarCandidatosTelegram(env) {
  const corteJanela = new Date(Date.now() - LIMITE_IDADE_CANDIDATO_HORAS_TELEGRAM * 3600000).toISOString();
  const corte = corteJanela > TELEGRAM_ATIVADO_EM ? corteJanela : TELEGRAM_ATIVADO_EM;
  const endpoint =
    `${env.SUPABASE_URL}/rest/v1/articles?select=id,title,summary,content,buddy_summary,buddy_source,image_url,image_credit,published_at,original_url` +
    // Live Newsroom (2026-10-20): só matéria OWNews completa vai ao canal
    // (duplicada/insuficiente/legado não).
    `&status=eq.published&buddy_source=eq.ownews&published_at=gte.${encodeURIComponent(corte)}&order=published_at.desc&limit=50`;
  const resp = await fetch(endpoint, { headers: supabaseHeaders(env) });
  if (!resp.ok) throw new Error(`Supabase (articles) respondeu HTTP ${resp.status}`);
  return resp.json();
}

async function registrarResultadoTelegram(env, artigo, resultado) {
  const linha = {
    article_id: artigo.id,
    canonical_url: `https://ownews.com.br/noticia?id=${encodeURIComponent(artigo.id)}`,
    status: resultado.status === "publicado" ? "published" : "failed",
    motivo: resultado.motivo || null,
    pontuacao: resultado.pontuacao ?? null,
    categoria: resultado.categoria || null,
    tipo_envio: resultado.payload?.tipo || null,
    fallback_de_foto: !!resultado.fallbackDeFoto,
    furou_intervalo: !!resultado.furouIntervalo,
    telegram_message_id: resultado.telegramMessageId != null ? String(resultado.telegramMessageId) : null,
    error_message: resultado.status === "erro" ? resultado.motivo : null,
    published_at: resultado.status === "publicado" ? new Date().toISOString() : null
  };
  try {
    const resp = await fetch(`${env.SUPABASE_URL}/rest/v1/telegram_posts`, {
      method: "POST",
      headers: { ...supabaseHeaders(env), "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify(linha)
    });
    if (!resp.ok) {
      console.error("[Telegram] falha ao registrar resultado no Supabase, HTTP", resp.status);
    }
  } catch (erro) {
    console.error("[Telegram] erro ao registrar resultado:", erro.message);
  }
}

/* Ponto de entrada único do radar de notícias — Curadoria 2 Notícias/Dia (2026-10-08).
   Blindado: nunca lança — qualquer erro fica registrado no log, collector segue normalmente.

   FILOSOFIA: OWNews publica tudo. Telegram seleciona.
   Dois slots fixos/dia: manhã (08:50 BRT) e tarde (17:50 BRT).
   Slot pulado se não houver notícia com score >= LIMIAR_SLOT_TELEGRAM (12).
   Breaking news fora de slot exige score >= LIMIAR_BREAKING_TELEGRAM (22), máx 1/dia.
   Espaçamento: breaking < 45min antes de um slot → slot pulado. */
async function executarRadarTelegram(env) {
  try {
    if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHANNEL_ID) {
      return { ok: true, ativo: false, motivo: "secrets do Telegram não configurados" };
    }

    const agora = Date.now();
    const hojeStr = dataBRTString(agora);
    const slotAtivo = detectarSlotAtivo(agora);

    // ── 1. Slot: idempotência e espaçamento com breaking ───────────────────
    if (slotAtivo && env.SAUDE_KV) {
      const slotUsado = await env.SAUDE_KV.get(slotAtivo.kvKey);
      if (slotUsado === hojeStr) {
        return { ok: true, ativo: false, slotAtivo: slotAtivo.nome, motivo: `slot ${slotAtivo.nome} já foi usado hoje` };
      }
      const ultimoBreakingRaw = await env.SAUDE_KV.get("telegram_breaking_ultimo");
      if (ultimoBreakingRaw) {
        const desdeBreaking = agora - parseInt(ultimoBreakingRaw, 10);
        if (desdeBreaking >= 0 && desdeBreaking < ESPACO_MINIMO_BREAKING_SLOT_MS) {
          const min = Math.floor(desdeBreaking / 60000);
          await env.SAUDE_KV.put(slotAtivo.kvKey, hojeStr);
          console.log(`[Telegram] slot ${slotAtivo.nome} pulado — breaking há ${min}min (< 45min)`);
          return { ok: true, ativo: false, slotAtivo: slotAtivo.nome, slotSkipped: true, motivoSkip: "espaco_breaking", motivo: `slot ${slotAtivo.nome} pulado — breaking recente há ${min}min` };
        }
      }
    }

    // ── 2. Fora de slot: verificar cota de breaking do dia ─────────────────
    if (!slotAtivo && env.SAUDE_KV) {
      const breakingDia = await env.SAUDE_KV.get("telegram_breaking_dia");
      if (breakingDia === hojeStr) {
        return { ok: true, ativo: false, motivo: "fora de slot e breaking já enviado hoje" };
      }
    }

    // ── 3. Buscar histórico e candidatos ────────────────────────────────────
    const historicoResp = await buscarHistoricoTelegramPublicados(env);
    if (!historicoResp.ok) {
      console.warn("[Telegram] histórico indisponível, pulando:", historicoResp.motivo);
      return { ok: true, ativo: false, motivo: `histórico indisponível: ${historicoResp.motivo}` };
    }

    const todosCandidatos = await buscarCandidatosTelegram(env);
    const idsJaPublicados = (historicoResp.historico || []).map(h => h.article_id);
    const estado = computarEstadoEnviosTelegram(historicoResp.historico, agora);

    // ── 4. Limite diário de notícias (só se em slot) ────────────────────────
    if (slotAtivo && estado.enviadosHoje >= LIMITE_NOTICIAS_POR_DIA_TELEGRAM) {
      if (env.SAUDE_KV) await env.SAUDE_KV.put(slotAtivo.kvKey, hojeStr);
      return { ok: true, ativo: false, slotAtivo: slotAtivo.nome, motivo: `limite diário de ${LIMITE_NOTICIAS_POR_DIA_TELEGRAM} notícias já atingido` };
    }

    // ── 5. Selecionar melhor candidato ──────────────────────────────────────
    const limiar = slotAtivo ? LIMIAR_SLOT_TELEGRAM : LIMIAR_BREAKING_TELEGRAM;
    const candidatosElegiveis = todosCandidatos
      .filter(a => !idsJaPublicados.includes(a.id))
      .map(a => ({ artigo: a, ...avaliarElegibilidadeTelegram(a) }))
      .filter(c => c.elegivel && c.pontuacao >= limiar)
      .sort((a, b) => b.pontuacao - a.pontuacao);

    if (candidatosElegiveis.length === 0) {
      if (slotAtivo) {
        // Slot pulado: sem notícia relevante — registrar para não retornar
        console.log(`[Telegram] slot ${slotAtivo.nome} pulado — sem candidato com score >= ${LIMIAR_SLOT_TELEGRAM}`);
        if (env.SAUDE_KV) await env.SAUDE_KV.put(slotAtivo.kvKey, hojeStr);
        return { ok: true, ativo: false, slotAtivo: slotAtivo.nome, slotSkipped: true, motivoSkip: "sem_candidato_elegivel", motivo: `slot ${slotAtivo.nome} pulado — nenhum candidato com score >= ${LIMIAR_SLOT_TELEGRAM}` };
      }
      return { ok: true, ativo: false, motivo: `fora de slot — sem candidato de breaking (score >= ${LIMIAR_BREAKING_TELEGRAM})` };
    }

    const escolhido = candidatosElegiveis[0];
    const tipoEnvio = slotAtivo ? slotAtivo.nome : "breaking";

    // ── 6. Publicar o candidato escolhido ───────────────────────────────────
    const resultados = await processarArtigosParaTelegram(
      [escolhido.artigo],
      historicoResp.historico,
      "https://ownews.com.br",
      env,
      console,
      agora,
      { modoCuradoria: true, tipoSlot: tipoEnvio }
    );

    const porId = { [escolhido.artigo.id]: escolhido.artigo };
    for (const r of resultados) {
      if (r.status === "publicado" || r.status === "erro") {
        await registrarResultadoTelegram(env, porId[r.articleId], r);
      }
    }

    const publicou = resultados.some(r => r.status === "publicado");

    // ── 7. Atualizar KV ─────────────────────────────────────────────────────
    if (env.SAUDE_KV) {
      if (slotAtivo) {
        // Marcar slot como usado independente de sucesso (evitar retry no mesmo slot)
        await env.SAUDE_KV.put(slotAtivo.kvKey, hojeStr);
      } else if (publicou) {
        await env.SAUDE_KV.put("telegram_breaking_dia", hojeStr);
        await env.SAUDE_KV.put("telegram_breaking_ultimo", String(agora));
      }
    }

    return { ok: true, ativo: true, tipoEnvio, slotAtivo: slotAtivo?.nome ?? null, resultados };
  } catch (erro) {
    console.error("[Telegram] erro inesperado no radar, ignorado com segurança (collector não é afetado):", erro.message);
    return { ok: false, motivo: erro.message };
  }
}

/* =========================================================================
   TELEGRAM — AGENDADOR DIÁRIO (2026-09-28)
   =========================================================================
   Boletim de aeroportos às 06:23 BRT (09:23 UTC) + Dica Offshore às 12:00
   BRT (15:00 UTC). Durable Object Alarm — NÃO usa cron trigger (conta já
   está no limite 5/5 do plano Free). Blindado: nunca lança nem interrompe
   o collector em nenhuma circunstância. Idempotente: cada envio diário é
   marcado por data BRT em DO storage — nunca reenvia no mesmo dia.
   ========================================================================= */

const NOMES_AEROPORTO_AGENDADOR = {
  SBJR: "Jacarepaguá",
  SBMI: "Maricá",
  SBCB: "Cabo Frio",
  SBME: "Macaé",
  SBFS: "São Tomé",
  SBVT: "Vitória",
  SBAR: "Aracaju",
  SBSV: "Salvador",
  SBFZ: "Fortaleza",
  SBOI: "Oiapoque",
  SBMQ: "Macapá"
};

/* ==== DICAS OFFSHORE — CATÁLOGO VALIDADO + BARREIRA (08/11/2026) ====
   Incidente 07/11: o Telegram publicou "Caderneta de Inscrição Marítima (CIM)" — o documento é a
   Caderneta de Inscrição e Registro (CIR). Causa: as 88 dicas eram texto fixo escrito em 28/09 sem
   fonte (commit 3570f36) e iam direto ao canal, sem nenhuma checagem. Agora:
   FONTE → FATO CONFIRMADO (com trecho e data) → DICA → BARREIRA DETERMINÍSTICA → TELEGRAM.
   st: 'V' validada (entra na rotação) | 'R' precisa de revisão (fora) | 'X' bloqueada (errada; fora).
   r: risco B (prática geral, sem fato regulatório) | A (norma, documento, direito, prazo, número).
   f: fatos SUPPORTED — c (afirmação), u (fonte), e (trecho conferido na fonte), em (data da conferência).
   n: números que a dica pode conter (todo número fora desta lista bloqueia).
   Validade: B 365 dias (orientação prática, não muda com norma); A 90 dias (NR-37 teve 5 portarias de
   alteração entre 2019 e 2022 — revisão trimestral pega mudança antes de virar erro publicado). */
const FONTE_NR37 = 'https://www.gov.br/trabalho-e-emprego/pt-br/acesso-a-informacao/participacao-social/conselhos-e-orgaos-colegiados/comissao-tripartite-partitaria-permanente/arquivos/normas-regulamentadoras/nr-37-atualizada-2022-1.pdf';
const FONTE_NR35 = 'https://www.gov.br/trabalho-e-emprego/pt-br/acesso-a-informacao/participacao-social/conselhos-e-orgaos-colegiados/comissao-tripartite-partitaria-permanente/normas-regulamentadora/normas-regulamentadoras-vigentes/nr-35-atualizada-2025-1.pdf';
const FONTE_CIR = 'https://www.gov.br/pt-br/servicos/revalidar-ou-emitir-2a-via-de-certificado-modelo-dpc-1034';
const FONTE_5811 = 'https://www.planalto.gov.br/ccivil_03/leis/1970-1979/L5811.htm';
const DICAS_VALIDADE_DIAS = { B: 365, A: 90 };
const DICAS_CATALOGO = [
  // ── Validadas com fonte oficial (risco A) ──
  { id: 'nr37-o-que-e', st: 'V', r: 'A', fonte: 'NR-37 / Ministério do Trabalho e Emprego', n: ['37'],
    t: 'A NR-37 é a Norma Regulamentadora de Segurança e Saúde em Plataformas de Petróleo. Vale conhecer os capítulos que tratam da sua rotina: condições de vivência, alimentação, saúde e emergências.',
    f: [{ c: 'Título da NR-37', u: FONTE_NR37, e: 'NR 37 - SEGURANÇA E SAÚDE EM PLATAFORMAS DE PETRÓLEO', em: '2026-11-08' }] },
  { id: 'ciplat', st: 'V', r: 'A', fonte: 'NR-37, item 37.8', n: ['37', '8', '37.8'],
    t: 'CIPLAT: em plataformas, a comissão de prevenção é a Comissão Interna de Prevenção de Acidentes e de Assédio em Plataformas, prevista no item 37.8 da NR-37. Saiba quem são os representantes da sua unidade.',
    f: [{ c: 'CIPLAT no item 37.8', u: FONTE_NR37, e: '37.8 Comissão Interna de Prevenção de Acidentes e de Assédio em Plataformas CIPLAT', em: '2026-11-08' }] },
  { id: 'gerente-plataforma', st: 'V', r: 'A', fonte: 'NR-37', n: ['37'],
    t: 'Na NR-37, o responsável pela unidade é chamado de gerente da plataforma. Saiba quem ocupa a função a bordo e siga a cadeia de comando em emergência.',
    f: [{ c: 'Termo "gerente da plataforma"', u: FONTE_NR37, e: 'O gerente da plataforma ou seu preposto deve realizar inspeções semanais', em: '2026-11-08' }] },
  { id: 'vivencia', st: 'V', r: 'A', fonte: 'NR-37, item 37.12', n: ['37', '12', '37.12'],
    t: 'A NR-37 tem um capítulo sobre condições de vivência a bordo (item 37.12), que inclui alojamentos, refeitório e áreas de lazer. Barulho ou problema no camarote deve ser relatado.',
    f: [{ c: 'Item 37.12 e áreas de vivência', u: FONTE_NR37, e: '37.12 Condições de vivência a bordo', em: '2026-11-08' }] },
  { id: 'alimentacao', st: 'V', r: 'A', fonte: 'NR-37, item 37.13', n: ['37', '13', '37.13'],
    t: 'Alimentação a bordo tem capítulo próprio na NR-37 (item 37.13), com inspeções semanais do gerente da plataforma ou seu preposto sobre víveres e água potável. Problema de qualidade deve ser relatado.',
    f: [{ c: 'Item 37.13 e inspeções semanais', u: FONTE_NR37, e: 'O gerente da plataforma ou seu preposto deve realizar inspeções semanais para verificar: a) a quantidade, a qualidade e a validade do aprovisionamento de víveres e de água potável', em: '2026-11-08' }] },
  { id: 'saude-mental', st: 'V', r: 'A', fonte: 'NR-37', n: ['37'],
    t: 'Saúde mental: a NR-37 prevê programas de promoção e prevenção em saúde para mitigar os fatores de riscos psicossociais identificados. Se o isolamento ou o cansaço estiverem pesando, procure o serviço de saúde da empresa.',
    f: [{ c: 'Programas sobre riscos psicossociais', u: FONTE_NR37, e: 'programas de promoção e prevenção em saúde, visando implantar medidas para mitigar os fatores de riscos psicossociais identificados', em: '2026-11-08' }] },
  { id: 'telemedicina', st: 'V', r: 'A', fonte: 'NR-37', n: ['37'],
    t: 'Telemedicina: a NR-37 exige sistema de telemedicina entre o profissional de saúde a bordo e médicos especialistas em terra, a qualquer hora do dia ou da noite. Saiba como ele funciona na sua unidade.',
    f: [{ c: 'Telemedicina 24 h', u: FONTE_NR37, e: 'disponibilizar sistema de telemedicina entre o profissional de saúde a bordo e os médicos especialistas em terra, a qualquer hora do dia ou da noite', em: '2026-11-08' }] },
  { id: 'altura-nr35', st: 'V', r: 'A', fonte: 'NR-35, item 35.2.1', n: ['35', '2,0', '2.0', '35.2.1', '2', '1'],
    t: 'Trabalho em altura: a NR-35 se aplica a toda atividade com diferença de nível acima de 2,0 m do nível inferior, onde haja risco de queda. Siga a análise de risco e a permissão de trabalho da sua unidade.',
    f: [{ c: 'Campo de aplicação da NR-35', u: FONTE_NR35, e: '35.2.1 Aplica-se o disposto nessa Norma a toda atividade com diferença de nível acima de 2,0m (dois metros) do nível inferior, onde haja risco de queda', em: '2026-11-08' }] },
  { id: 'analise-de-risco', st: 'V', r: 'A', fonte: 'NR-35, item 35.3.1', n: ['35'],
    t: 'Análise de Risco (AR) e Permissão de Trabalho (PT): a NR-35 manda a organização assegurar a análise de risco e, quando aplicável, a emissão da PT. Participe da análise de verdade — é ali que se combina como trabalhar com segurança.',
    f: [{ c: 'AR e PT na NR-35', u: FONTE_NR35, e: 'assegurar a realização da Análise de Risco - AR e, quando aplicável, a emissão da Permissão de Trabalho - PT', em: '2026-11-08' }] },
  { id: 'pob', st: 'V', r: 'A', fonte: 'NR-37', n: [],
    t: 'POB (People On Board): ao chegar, confirme que seu nome entrou na lista de pessoas a bordo. Em emergência, é por ela que se faz a contagem.',
    f: [{ c: 'Expansão de POB', u: FONTE_NR37, e: 'People On Board - POB', em: '2026-11-08' }] },
  { id: 'cir', st: 'V', r: 'A', fonte: 'Marinha do Brasil (gov.br)', n: ['1034'],
    t: 'CIR (Caderneta de Inscrição e Registro): é o documento do aquaviário cadastrado pela Marinha do Brasil. Se a sua função a bordo é de aquaviário, mantenha a CIR e os certificados DPC-1034 em dia.',
    f: [{ c: 'Nome e contexto da CIR', u: FONTE_CIR, e: 'Caderneta de Inscrição e Registro (CIR)', em: '2026-11-08', verificar: ['Caderneta de Inscrição e Registro'] },
        { c: 'Certificados DPC-1034', u: FONTE_CIR, e: 'Certificados de Cursos de Habilitação modelo 1034', em: '2026-11-08', verificar: ['1034'] }] },
  { id: 'lei-5811', st: 'V', r: 'A', fonte: 'Lei 5.811/1972 (Planalto)', n: ['5.811', '5811', '1972', '12', '24', '4'],
    t: 'Lei 5.811/1972: regula o regime de revezamento nas atividades de petróleo. No turno de 12 horas, restrito a situações como exploração e produção no mar, a lei prevê alojamento gratuito e repouso de 24 horas consecutivas para cada turno trabalhado (art. 4º).',
    f: [{ c: 'Turno de 12 h restrito', u: FONTE_5811, e: 'ficando a utilização do turno de 12 (doze) horas restrita às seguintes situações especiais', em: '2026-11-08' },
        { c: 'Art. 4º: alojamento e repouso', u: FONTE_5811, e: 'Repouso de 24 (vinte e quatro) horas consecutivas para cada turno trabalhado', em: '2026-11-08' }] },
  { id: 'redemet', st: 'V', r: 'B', fonte: 'REDEMET / DECEA', n: [],
    t: 'Antes do embarque, dá para acompanhar a meteorologia dos aeroportos na REDEMET (redemet.decea.mil.br), do DECEA. Tempo ruim pode atrasar ou suspender voos de helicóptero.',
    f: [{ c: 'Site oficial', u: 'https://redemet.decea.mil.br/', e: 'REDEMET', em: '2026-11-08', verificar: [] }] },
  // ── Validadas: orientação prática, sem afirmação regulatória nem número (risco B) ──
  { id: 'quase-acidente', st: 'V', r: 'B', t: 'Quase acidente (near miss): relatar o que quase deu errado ajuda a corrigir o problema antes que alguém se machuque. Use o canal de relato da sua empresa.' },
  { id: 'carga-suspensa', st: 'V', r: 'B', t: 'Nunca fique embaixo de carga suspensa nem no caminho dela durante o içamento. Viu eslinga ou acessório danificado? Avise antes de a operação começar.' },
  { id: 'reuniao-seguranca', st: 'V', r: 'B', t: 'Reunião de segurança: use o espaço para relatar o que você observou. Um relato simples pode evitar um acidente no turno seguinte.' },
  { id: 'posto-abandono', st: 'V', r: 'B', t: 'Ao chegar a bordo, aprenda onde ficam o seu ponto de reunião e o seu posto de abandono antes do primeiro turno — e participe dos exercícios de emergência.' },
  { id: 'exercicios', st: 'V', r: 'B', t: 'Exercícios de emergência: participe de verdade. É no exercício que você descobre o caminho mais rápido até o seu ponto de reunião.' },
  { id: 'familia', st: 'V', r: 'B', t: 'Comunicação com a família: combine antes de embarcar os horários para falar, o que fazer em emergência familiar e o contato do RH da empresa.' },
  { id: 'saude-a-bordo', st: 'V', r: 'B', t: 'Não está bem a bordo? Procure o profissional de saúde da unidade. Conheça antes o procedimento da sua empresa para desembarque por motivo de saúde.' },
  { id: 'sono-turno', st: 'V', r: 'B', t: 'Turno a bordo: proteja o seu sono. Durma no horário de folga, evite cafeína perto da hora de deitar e use protetor auricular se precisar.' },
  { id: 'curriculo', st: 'V', r: 'B', t: 'Currículo offshore: liste seus certificados com data de emissão e de vencimento e mantenha tudo atualizado e fácil de conferir.' },
  { id: 'registros', st: 'V', r: 'B', t: 'Guarde os comprovantes de cada embarque (ordem de embarque, registros de horário). Se houver divergência no pagamento, eles são a sua prova mais direta.' },
  { id: 'mala', st: 'V', r: 'B', t: 'Planejamento de embarque: deixe a mala pronta com antecedência — documentos, certificados, remédios com receita e roupas para o período. Deixar para a última hora é como se esquecem itens.' },
  { id: 'arquivo-digital', st: 'V', r: 'B', t: 'Arquivo digital: guarde no celular fotos dos certificados e documentos pessoais. Em perda ou emergência, isso agiliza a reposição.' },
  { id: 'handover', st: 'V', r: 'B', t: 'Troca de turno (handover): passe tudo — atividades em andamento, anomalias e pendências. Uma passagem bem feita é parte da segurança da operação.' },
  { id: 'financas', st: 'V', r: 'B', t: 'Finanças: com poucas despesas a bordo, o embarque é uma boa hora para guardar parte do salário. Programe a reserva para o dia em que o pagamento cai.' },
  { id: 'fpso', st: 'V', r: 'B', t: 'FPSO (Floating Production Storage and Offloading): unidade flutuante que produz, armazena e transfere petróleo. Conhecer a função de cada módulo ajuda na comunicação a bordo.' },
  { id: 'bop', st: 'V', r: 'B', t: 'BOP (Blowout Preventer): é o equipamento de segurança do poço que serve para impedir o descontrole (blowout). Em sondas, é um dos itens mais críticos da operação.' },
  { id: 'toolbox', st: 'V', r: 'B', t: 'Conversa antes da tarefa (toolbox meeting): é o momento de alinhar o que vai ser feito, os riscos e os controles. Tire dúvidas ali, não no meio da operação.' },
  { id: 'cadeia-comando', st: 'V', r: 'B', t: 'Discordou de uma decisão de segurança? Use os canais formais e fale com a liderança. Discussão no meio da operação cria risco adicional.' },
  { id: 'convivencia', st: 'V', r: 'B', t: 'Convivência a bordo: muitos dias no mesmo espaço pedem paciência. Resolva desentendimentos cedo e com a liderança, antes que cresçam.' },
  { id: 'sono-colega', st: 'V', r: 'B', t: 'Camarote dividido: respeite o horário de sono de quem está de folga. O descanso do colega é a segurança do turno dele.' },
  { id: 'aprendiz', st: 'V', r: 'B', t: 'Primeiro embarque: pergunte e ouça os mais experientes. Muito do que se aprende a bordo não está em manual.' },
  { id: 'celular', st: 'V', r: 'B', t: 'Celular durante a tarefa divide a atenção. Siga a regra da sua unidade e guarde o aparelho enquanto trabalha.' },
  { id: 'simops', st: 'V', r: 'B', t: 'SIMOPS (Simultaneous Operations): quando duas operações acontecem ao mesmo tempo na unidade, a coordenação entre as equipes precisa ser redobrada.' },
  { id: 'psv-ahts', st: 'V', r: 'B', t: 'PSV (Platform Supply Vessel) leva suprimentos às unidades. AHTS (Anchor Handling Tug Supply) maneja âncoras e também faz suprimento. OSV é o termo geral para os navios de apoio.' },
  { id: 'bagagem', st: 'V', r: 'B', t: 'Bagagem no helicóptero tem limite de peso, que depende da aeronave. Confirme com a logística da sua empresa antes de sair de casa.' },
  { id: 'voo-escalas', st: 'V', r: 'B', t: 'O voo de helicóptero pode passar por outras unidades antes do seu destino. Leve um lanche e conte com espera no heliporto.' },
  { id: 'mudanca-escala', st: 'V', r: 'B', t: 'Mudanças de embarque podem chegar em cima da hora. Mala pronta com documentos e certificados evita correria e esquecimento.' },
  { id: 'confirmacao-voo', st: 'V', r: 'B', t: 'Sem confirmação formal do voo? Fale com a logística da sua empresa antes de sair de casa — não conte com o embarque sem ela.' },
  { id: 'anomalias', st: 'V', r: 'B', t: 'Ruído diferente, vazamento ou vibração estranha: avise a supervisão na hora, mesmo que pareça pouco. Pegar cedo evita parada e acidente.' },
  { id: 'hidratacao', st: 'V', r: 'B', t: 'Hidratação: no convés, sob sol e calor, beba água ao longo do turno — não espere sentir sede.' },
  // ── Precisam de revisão (fora da rotação até haver fonte oficial conferida) ──
  { id: 'h2s', st: 'R', r: 'A', motivo: 'Propriedade do H2S descrita de forma imprecisa ("inodoro"); requer fonte técnica oficial.' },
  { id: 'epi-lista', st: 'R', r: 'A', motivo: 'Lista de EPIs atribuída à NR-37 sem conferência.' },
  { id: 'loto', st: 'R', r: 'A', motivo: 'Procedimento de bloqueio de energias sem fonte normativa conferida (NR-10/NR-12).' },
  { id: 'espaco-confinado', st: 'R', r: 'A', motivo: 'Requisitos da NR-33 sem conferência.' },
  { id: 'pan-pan-mayday', st: 'R', r: 'A', motivo: 'Comunicação de emergência (VHF 16) sem fonte oficial conferida.' },
  { id: 'huet', st: 'R', r: 'A', motivo: 'Obrigatoriedade e validade do HUET dependem da operadora/padrão; sem fonte oficial.' },
  { id: 'aso', st: 'R', r: 'A', motivo: 'Validade do ASO e exigências sem conferência na NR-07/NR-37.' },
  { id: 'sobrevivencia', st: 'R', r: 'A', motivo: 'Renovação "obrigatória" do curso de sobrevivência sem fonte.' },
  { id: 'cracha', st: 'R', r: 'B', motivo: 'Procedimento de biometria/crachá é da empresa; texto generalizava.' },
  { id: 'fumo', st: 'R', r: 'A', motivo: 'Penalidade ("desembarque imediato") é regra de empresa, não universal.' },
  { id: 'sindicatos', st: 'R', r: 'A', motivo: 'Abrangência dos sindicatos por bacia sem fonte.' },
  { id: 'escala-14x14', st: 'R', r: 'A', motivo: 'Direitos listados como universais dependem de ACT/CCT e regime.' },
  { id: 'escala-28x28', st: 'R', r: 'A', motivo: 'Afirmação sobre cômputo de viagem sem fonte.' },
  { id: 'carreira', st: 'R', r: 'B', motivo: 'Hierarquia de cargos varia por empresa.' },
  { id: 'multifuncao', st: 'R', r: 'B', motivo: 'Afirma maior remuneração sem dado.' },
  { id: 'cursos-vencimento', st: 'R', r: 'A', motivo: 'Lista de cursos e prazos sem fonte.' },
  { id: 'esocial', st: 'R', r: 'A', motivo: 'Eventos de SST no eSocial sem conferência.' },
  { id: 'aso-laudo', st: 'R', r: 'A', motivo: 'Distinção ASO × laudo sem fonte normativa.' },
  { id: 'moc', st: 'R', r: 'A', motivo: 'Exigência de MOC formal apresentada como regra geral.' },
  { id: 'esd-piper', st: 'R', r: 'A', motivo: 'Siglas ESD/EDP e relação com Piper Alpha sem fonte.' },
  { id: 'lsa', st: 'R', r: 'A', motivo: 'Expansão "EBE (Emergency Breathing Apparatus)" incorreta/sem fonte.' },
  { id: 'sps', st: 'R', r: 'A', motivo: 'Sigla SPS e procedimento de investigação sem fonte.' },
  { id: 'piper-alpha', st: 'R', r: 'A', motivo: 'Dados históricos (mortos, causas) sem fonte conferida.' },
  { id: 'deepwater-horizon', st: 'R', r: 'A', motivo: 'Dados históricos sem fonte; texto atribuía a plataforma à BP (era da Transocean, afretada pela BP).' },
  { id: 'pre-sal-historia', st: 'R', r: 'A', motivo: 'Datas do primeiro óleo do pré-sal sem fonte conferida.' },
  { id: 'pre-sal-regime', st: 'R', r: 'A', motivo: 'Regime de contratação do pré-sal sem fonte.' },
  { id: 'bacias', st: 'R', r: 'A', motivo: 'Ranking de produção entre bacias sem dado da ANP.' },
  { id: 'escala-noruega', st: 'R', r: 'A', motivo: 'Comparação internacional e efeito na saúde sem fonte.' },
  { id: 'transfer-barco', st: 'R', r: 'A', motivo: 'Sigla NOB e critérios de transferência sem fonte.' },
  { id: 'stop-work', st: 'R', r: 'A', motivo: 'Direito de recusa: na NR-37 é específico de ações de resposta a emergência; texto generalizava.' },
  { id: 'seguro-vida', st: 'R', r: 'A', motivo: 'Exclusões de apólice afirmadas sem fonte.' },
  { id: 'abandono-sequencia', st: 'R', r: 'A', motivo: 'Sequência de abandono depende do plano da unidade.' },
  { id: 'sipat', st: 'R', r: 'A', motivo: 'SIPAT não aparece na NR-37; aplicação a bordo não confirmada.' },
  { id: 'modu', st: 'R', r: 'B', motivo: 'Comparação de regimes entre MODU e FPSO sem fonte.' },
  { id: 'ccr', st: 'R', r: 'B', motivo: 'Expansão de CCR não conferida em fonte oficial.' },
  // ── Bloqueadas: erradas ou sem base (registro da auditoria; nunca entram) ──
  { id: 'cim', st: 'X', r: 'A', motivo: 'Sigla e nome errados: "Caderneta de Inscrição Marítima (CIM)". O documento é a CIR (Caderneta de Inscrição e Registro) — ver dica "cir".' },
  { id: 'carteira-maritimo', st: 'X', r: 'A', motivo: '"Carteira de marítimo" não é o nome do documento e afirmava exigência para todo trabalho em navio-plataforma; substituída pela dica "cir".' },
  { id: 'passaporte', st: 'X', r: 'A', motivo: 'Afirmação sem base: rotas de helicóptero cruzando ZEE de outros países e passaporte com 6 meses de validade.' },
  { id: 'canal-anonimo', st: 'X', r: 'A', motivo: 'Atribuía à NR-37 a obrigação de canal anônimo — não consta na norma.' },
  { id: 'intervalo-11h', st: 'X', r: 'A', motivo: '"Mínimo legal de 11 horas" contradiz o regime da Lei 5.811 (repouso de 24 h por turno de 12 h).' },
  { id: 'huet-nr37', st: 'X', r: 'A', motivo: 'Atribuía HUET à NR-37 — a norma não trata de HUET.' },
  { id: 'oim-encarregado', st: 'X', r: 'A', motivo: '"Encarregado Geral previsto na NR-37" não existe; a norma usa "gerente da plataforma" — ver dica "gerente-plataforma".' },
  { id: 'dp-fpso', st: 'X', r: 'A', motivo: 'Dizia que o DP mantém FPSO sobre o poço sem âncoras — FPSO em geral é ancorada; erro técnico.' },
  { id: 'anp-0800', st: 'X', r: 'A', motivo: 'Telefone "0800 725 6451" e nome "SAT" da ANP não confirmados — risco de número errado.' },
  { id: 'opep-plancon', st: 'X', r: 'A', motivo: 'Sigla OPEP usada como "Plano de Emergência Individual" (o plano é o PEI); siglas sem fonte.' },
  { id: 'anac-1h', st: 'X', r: 'A', motivo: '"A ANAC exige chegada com 1 hora de antecedência" sem base normativa.' },
  { id: 'cipa-nr5', st: 'X', r: 'A', motivo: 'Em plataformas a comissão é a CIPLAT (NR-37 item 37.8), não CIPA da NR-5; estabilidade descrita de forma imprecisa — ver dica "ciplat".' },
  { id: 'near-miss-punicao', st: 'X', r: 'B', motivo: '"Reportar nunca gera punição" é generalização sem base — ver dica "quase-acidente".' }
];

/* Siglas que uma dica pode usar e as únicas expansões aceitas (conferidas na fonte da dica ou de uso
   técnico consolidado sem ambiguidade). Sigla fora da lista ou expansão diferente = BLOCK. */
const DICAS_SIGLAS = {
  NR: [], CIPLAT: ['Comissão Interna de Prevenção de Acidentes e de Assédio em Plataformas'], AR: ['Análise de Risco'], PT: ['Permissão de Trabalho'],
  POB: ['People On Board'], CIR: ['Caderneta de Inscrição e Registro'], DPC: [], REDEMET: [], DECEA: [],
  FPSO: ['Floating Production Storage and Offloading'], BOP: ['Blowout Preventer', 'Blow-Out Preventer'], SIMOPS: ['Simultaneous Operations'],
  PSV: ['Platform Supply Vessel'], AHTS: ['Anchor Handling Tug Supply'], OSV: [], RH: []
};
const semAcentoDica = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/* Barreira determinística (custo zero, sem IA). Devolve { veredito: PASS|BLOCK, motivos[] }. */
function validarTextoDica(dica) {
  const motivos = [];
  const t = String(dica && dica.t || '');
  if (!t || t.length < 40) motivos.push('texto_vazio');
  if (typeof textoEmIngles === 'function' && textoEmIngles(t)) motivos.push('idioma');
  // Siglas: toda palavra em maiúsculas (2–7 letras/dígitos) precisa estar no dicionário.
  for (const m of t.matchAll(/\b([A-Z][A-Z0-9]{1,6})\b/g)) {
    const sg = m[1];
    if (!(sg in DICAS_SIGLAS)) { motivos.push('sigla_nao_confirmada:' + sg); continue; }
    const aceitas = DICAS_SIGLAS[sg].map(semAcentoDica);
    // "SIGLA (expansão)" ou "SIGLA — expansão" (travessão com espaços; "NR-37"/"DPC-1034" não são expansão).
    const depois = /^(?:\s*\(([^)]{3,90})\)|\s+[—–-]\s+([^.:;,(]{3,90}))/.exec(t.slice(m.index + sg.length));
    const exp = depois && (depois[1] || depois[2]);
    if (exp && /\s/.test(exp.trim()) && (!aceitas.length || !aceitas.some((a) => semAcentoDica(exp).startsWith(a)))) motivos.push('expansao_nao_confirmada:' + sg);
    const antes = /([^.:;()]{3,90})\(\s*$/.exec(t.slice(0, m.index));
    if (antes && t.slice(m.index + sg.length).trimStart().startsWith(')') && (!aceitas.length || !aceitas.some((a) => semAcentoDica(antes[1]).endsWith(a)))) motivos.push('expansao_nao_confirmada:' + sg);
  }
  // Números: todo número precisa estar na lista da dica (fato conferido).
  const permitidos = new Set((dica.n || []).map(String));
  for (const m of t.matchAll(/\d+(?:[.,]\d+)*/g)) if (!permitidos.has(m[0])) motivos.push('numero_sem_fonte:' + m[0]);
  // Risco A: precisa de fato SUPPORTED com fonte e data.
  if (dica.r === 'A' && !(dica.f || []).length) motivos.push('sem_fonte');
  return { veredito: motivos.length ? 'BLOCK' : 'PASS', motivos };
}
const DICAS_ENVIADAS_ANTES_DO_CATALOGO = { 'sono-turno': Date.parse('2026-10-19T15:00:00Z'), 'lei-5811': Date.parse('2026-10-28T15:00:00Z'), 'registros': Date.parse('2026-10-29T15:00:00Z'), 'mala': Date.parse('2026-10-31T15:00:00Z'), 'arquivo-digital': Date.parse('2026-11-01T15:00:00Z'), 'handover': Date.parse('2026-11-02T15:00:00Z'), 'financas': Date.parse('2026-11-03T15:00:00Z'), 'cir': Date.parse('2026-11-07T15:00:00Z') };
function validadeDicaExpirada(dica, agoraMs) {
  const dias = DICAS_VALIDADE_DIAS[dica.r] || 90;
  const datas = (dica.f || []).map((x) => Date.parse(x.em)).filter(Number.isFinite);
  if (!datas.length) return dica.r === 'A';
  return agoraMs - Math.min(...datas) > dias * 86400000;
}
/* Revalidação quando a conferência venceu: baixa a fonte e procura os trechos em `verificar` (padrão:
   o trecho `e`). PDF comprimido não dá para conferir aqui → não revalida (pula até nova auditoria). */
async function revalidarDica(dica) {
  for (const fato of dica.f || []) {
    if (/\.pdf($|\?)/i.test(fato.u)) return { ok: false, motivo: 'fonte_pdf_exige_auditoria' };
    let html;
    try {
      const r = await fetch(fato.u, { headers: { 'User-Agent': 'OWNews/1.0 - OffshoreWorks news collector' }, signal: AbortSignal.timeout(10000) });
      if (!r.ok) return { ok: false, motivo: 'fonte_http_' + r.status };
      html = semAcentoDica(await r.text());
    } catch (e) { return { ok: false, motivo: 'fonte_indisponivel' }; }
    for (const ev of (fato.verificar || [fato.e])) if (ev && !html.includes(semAcentoDica(ev))) return { ok: false, motivo: 'trecho_nao_encontrado' };
  }
  return { ok: true };
}
/* Escolha do ciclo: rotação diária entre as VALIDADAS; a barreira roda na escolhida e, se bloquear,
   passa para a próxima validada que não saiu nos últimos 30 dias. Nenhuma passou → não envia.
   Nunca pede texto novo à IA. Devolve também o registro do ciclo (log). */
async function escolherDicaValidada(agoraMs, enviadas, opcoes) {
  const revalidar = (opcoes && opcoes.revalidar) || revalidarDica;
  const validas = DICAS_CATALOGO.filter((d) => d.st === 'V');
  const tentativas = [];
  if (!validas.length) return { dica: null, tentativas, motivo: 'nenhuma_dica_validada' };
  const brt = new Date(agoraMs - 3 * 3600000);
  const dia = Math.floor((Date.UTC(brt.getUTCFullYear(), brt.getUTCMonth(), brt.getUTCDate()) - Date.UTC(brt.getUTCFullYear(), 0, 1)) / 86400000);
  const ordem = validas.map((_, i) => validas[(dia + i) % validas.length]);
  const recente = (d, dias) => enviadas && enviadas[d.id] && agoraMs - enviadas[d.id] < dias * 86400000;
  for (const janela of [30, 7, 0]) {
    for (const d of ordem) {
      if (janela && recente(d, janela)) continue;
      if (tentativas.some((x) => x.id === d.id)) continue;
      let v;
      try {
        v = validarTextoDica(d);
        if (v.veredito === 'PASS' && validadeDicaExpirada(d, agoraMs)) {
          const rv = await revalidar(d);
          if (!rv.ok) v = { veredito: 'BLOCK', motivos: ['validacao_vencida:' + rv.motivo] };
        }
      } catch (e) { v = { veredito: 'BLOCK', motivos: ['validador_falhou'] }; }
      tentativas.push({ id: d.id, veredito: v.veredito, motivos: v.motivos });
      if (v.veredito === 'PASS') return { dica: d, tentativas };
    }
  }
  return { dica: null, tentativas, motivo: 'nenhuma_dica_passou' };
}
function proximoHorarioAgendadorUTC(agora, horaAlvo, minutoAlvo) {
  const d = new Date(agora);
  d.setUTCHours(horaAlvo, minutoAlvo, 0, 0);
  // Se já passou (ou está a menos de 30s), agenda para o dia seguinte
  if (d.getTime() <= agora + 30000) d.setUTCDate(d.getUTCDate() + 1);
  return d.getTime();
}

function proximoAlarmeAgendador(agora, ultimoTipoEnviado) {
  // Após enviar boletim → próximo é dica (15:00 UTC = 12:00 BRT)
  if (ultimoTipoEnviado === "boletim") return proximoHorarioAgendadorUTC(agora, 15, 0);
  // Após enviar dica (ou sem histórico) → próximo é boletim (09:23 UTC = 06:23 BRT)
  return proximoHorarioAgendadorUTC(agora, 9, 23);
}

/* Cadência das Dicas Offshore (08/11/2026): uma a cada 2 dias, 12:00 BRT, a partir da âncora fixa
   08/11/2026 (primeira dica da nova cadência). Conta dias-calendário de America/Sao_Paulo (UTC−3 fixo,
   sem horário de verão desde 2019) entre a âncora e hoje — não depende de dia par/ímpar, mês ou ano.
   Ciclo bloqueado ou sem dica continua contando: a agenda nunca desliza. */
const DICA_CADENCIA_ANCORA = '2026-11-08';
const DICA_CADENCIA_DIAS = 2;
function diasDesdeAncoraDica(agoraMs) {
  const [a, m, d] = dataBRTString(agoraMs).split('-').map(Number);
  const [aa, am, ad] = DICA_CADENCIA_ANCORA.split('-').map(Number);
  return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(aa, am - 1, ad)) / 86400000);
}
function diaDeCicloDica(agoraMs) {
  const n = diasDesdeAncoraDica(agoraMs);
  return ((n % DICA_CADENCIA_DIAS) + DICA_CADENCIA_DIAS) % DICA_CADENCIA_DIAS === 0;
}
// Próxima execução programada (15:00 UTC = 12:00 BRT): hoje, se for dia de ciclo e ainda não passou do horário.
function proximoCicloDica(agoraMs, jaExecutouHoje) {
  for (let i = 0; i <= DICA_CADENCIA_DIAS; i++) {
    const dia = agoraMs + i * 86400000;
    if (!diaDeCicloDica(dia)) continue;
    const [a, m, d] = dataBRTString(dia).split('-').map(Number);
    const em = Date.UTC(a, m - 1, d, 15, 0, 0);
    if (i === 0 && (jaExecutouHoje || agoraMs >= Date.UTC(a, m - 1, d, 17, 0, 0))) continue;
    return new Date(em).toISOString();
  }
  return null;
}

function dataBRTString(agora) {
  const d = new Date(agora - 3 * 3600000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

function extrairIcaoEStatus(entrada) {
  const dados = entrada.dados;
  if (Array.isArray(dados)) return { icao: dados[0] || null, status: dados[4] || null };
  return { icao: dados?.icao || null, status: dados?.status || null };
}

function classificarCondicaoMeteo(status) {
  if (status === "g") return { emoji: "🟢", label: "VERDE", ordem: 0 };
  if (status === "y") return { emoji: "🟡", label: "AMARELO", ordem: 1 };
  if (status === "r") return { emoji: "🔴", label: "VERMELHO", ordem: 2 };
  return { emoji: "⚪", label: "SEM INFORMAÇÃO", ordem: 3 };
}

async function obterSnapshotAeroportosDoKV(env) {
  if (!env.SAUDE_KV) return null;
  try {
    const bruto = await env.SAUDE_KV.get("aeroportos_snapshot");
    if (!bruto) return null;
    return JSON.parse(bruto);
  } catch { return null; }
}

async function salvarSnapshotAeroportosNoKV(env, snapshot) {
  if (!env.SAUDE_KV) return;
  try {
    await env.SAUDE_KV.put("aeroportos_snapshot", JSON.stringify({
      ...snapshot,
      fetched_at: new Date().toISOString()
    }), { expirationTtl: 7200 });
  } catch {}
}

function formatarBoletimAeroportos(snapshotAeroportos, agora) {
  if (!snapshotAeroportos || !Array.isArray(snapshotAeroportos.aeroportos)) return null;
  const entradas = snapshotAeroportos.aeroportos;
  if (!entradas.length) return null;

  const comInfo = entradas.filter((e) => {
    const { status } = extrairIcaoEStatus(e);
    return status || (e.clima && e.clima.horarioUTC);
  });
  if (!comInfo.length) return null;

  const PRIORIDADE_ICAO = ["SBJR", "SBMI", "SBCB", "SBME", "SBFS", "SBVT", "SBAR", "SBSV", "SBFZ", "SBOI", "SBMQ"];
  const ordenados = [...comInfo].sort((a, b) => {
    const { icao: ia } = extrairIcaoEStatus(a);
    const { icao: ib } = extrairIcaoEStatus(b);
    const pa = PRIORIDADE_ICAO.indexOf(ia);
    const pb = PRIORIDADE_ICAO.indexOf(ib);
    if (pa !== -1 && pb !== -1) return pa - pb;
    if (pa !== -1) return -1;
    if (pb !== -1) return 1;
    return classificarCondicaoMeteo(extrairIcaoEStatus(a).status).ordem -
           classificarCondicaoMeteo(extrairIcaoEStatus(b).status).ordem;
  });

  const brt = new Date(agora - 3 * 3600000);
  const hora = String(brt.getUTCHours()).padStart(2, "0") + ":" + String(brt.getUTCMinutes()).padStart(2, "0");

  let texto = `🌤️ <b>CONDIÇÕES DOS AEROPORTOS OFFSHORE</b>\nAtualizado às ${hora} BRT\n`;
  let comMetar = 0;

  for (const entrada of ordenados) {
    const { icao, status } = extrairIcaoEStatus(entrada);
    const nome = NOMES_AEROPORTO_AGENDADOR[icao] || icao || "Aeroporto";
    const cond = classificarCondicaoMeteo(status);
    const c = entrada.clima || {};

    texto += `\n${cond.emoji} <b>${escaparHtmlTelegram(nome)}</b>\n`;
    texto += `Condição: ${cond.label}\n`;

    if (c.horarioUTC) {
      if (typeof c.temperatura === "number") texto += `🌡️ ${c.temperatura}°C\n`;
      if (c.vento) texto += `💨 Vento: ${c.vento}\n`;
      if (c.visibilidade) texto += `👁️ Visibilidade: ${c.visibilidade}\n`;
      if (c.teto) texto += `☁️ Teto: ${c.teto}\n`;
      if (c.tempo && c.tempo !== "Céu claro") texto += `🌦️ Tempo: ${c.tempo}\n`;
      texto += `🕒 Obs: ${c.horarioUTC}\n`;
      comMetar++;
    } else {
      texto += `⚪ Sem dado meteorológico disponível\n`;
    }
  }

  if (!comMetar) return null;

  texto += `\nownews.com.br/aeroportos`;
  return texto;
}

function textoTelegramDica(d) {
  return `💡 <b>DICA OFFSHORE</b>\n\n${escaparHtmlTelegram(d.t)}` + (d.r === 'A' && d.fonte ? `\n\n<i>Fonte: ${escaparHtmlTelegram(d.fonte)}</i>` : '') + `\n\nownews.com.br`;
}
function resumoCatalogoDicas(agoraMs) {
  const v = DICAS_CATALOGO.filter((d) => d.st === 'V');
  return { total: DICAS_CATALOGO.length, validadas: v.length, revisao: DICAS_CATALOGO.filter((d) => d.st === 'R').length, bloqueadas: DICAS_CATALOGO.filter((d) => d.st === 'X').length,
    validacao_vencida: v.filter((d) => validadeDicaExpirada(d, agoraMs)).length,
    ultima_conferencia: v.flatMap((d) => (d.f || []).map((x) => x.em)).sort().pop() || null };
}

async function publicarMensagemDiretaTelegram(env, texto) {
  const dryRun = env.TELEGRAM_DRY_RUN !== "false";
  if (dryRun) {
    console.log("[TelegramAgendador DRY_RUN] mensagem pronta:", texto.slice(0, 80) + "…");
    return { ok: true, dryRun: true };
  }
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHANNEL_ID) {
    return { ok: false, motivo: "secrets do Telegram não configurados" };
  }
  const base = `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}`;
  const resposta = await fetchComTimeoutTelegram(`${base}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: env.TELEGRAM_CHANNEL_ID, text: texto, parse_mode: "HTML" })
  });
  await interpretarRespostaTelegramApi(resposta, "TelegramAgendador/sendMessage");
  return { ok: true, enviado: true };
}

export class TelegramAgendadorPoller {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.pronto = this.inicializar();
  }

  async inicializar() {
    const alarmeExiste = await this.state.storage.getAlarm();
    if (!alarmeExiste) {
      await this.state.storage.setAlarm(proximoAlarmeAgendador(Date.now(), null));
    }
  }

  async fetch(request) {
    await this.pronto;
    const agora = Date.now();
    const hojeStr = dataBRTString(agora);
    const url = new URL(request.url);
    // One-time alarm reset endpoint — recalculates next alarm with current code
    if (url.pathname === "/reset-alarm") {
      const [boletimDia, dicaDia] = await Promise.all([
        this.state.storage.get("boletim_dia"),
        this.state.storage.get("dica_dia"),
      ]);
      // If both sent today → next is boletim tomorrow; if only boletim → next is dica today
      let ultimoTipo = null;
      if (boletimDia === hojeStr && dicaDia === hojeStr) ultimoTipo = "dica";
      else if (boletimDia === hojeStr) ultimoTipo = "boletim";
      const novoAlarme = proximoAlarmeAgendador(agora, ultimoTipo);
      await this.state.storage.setAlarm(novoAlarme);
      return new Response(JSON.stringify({
        ok: true, reset: true,
        proximo_alarme_iso: new Date(novoAlarme).toISOString()
      }), { headers: { "Content-Type": "application/json" } });
    }
    if (url.pathname === "/dicas-status") {
      const [ciclo, enviadas] = await Promise.all([this.state.storage.get("dica_ultimo_ciclo"), this.state.storage.get("dicas_enviadas")]);
      return Response.json({ ultimo_ciclo: ciclo || null, enviadas: enviadas || {} });
    }
    const [boletimDia, dicaDia, alarme] = await Promise.all([
      this.state.storage.get("boletim_dia"),
      this.state.storage.get("dica_dia"),
      this.state.storage.getAlarm()
    ]);
    return new Response(JSON.stringify({
      ok: true,
      tipo: "TelegramAgendadorPoller",
      hoje_brt: hojeStr,
      boletim_enviado_hoje: boletimDia === hojeStr,
      dica_enviada_hoje: dicaDia === hojeStr,
      boletim_dia_storage: boletimDia,
      dica_dia_storage: dicaDia,
      proximo_alarme_ms: alarme,
      proximo_alarme_iso: alarme ? new Date(alarme).toISOString() : null
    }), { headers: { "Content-Type": "application/json" } });
  }

  async alarm() {
    const agora = Date.now();
    const horaUTC = new Date(agora).getUTCHours();
    const hojeStr = dataBRTString(agora);
    let ultimoTipoEnviado = null;

    try {
      const boletimDia = await this.state.storage.get("boletim_dia");
      const dicaDia = await this.state.storage.get("dica_dia");
      const jaEnviouBoletim = boletimDia === hojeStr;
      const jaEnviouDica = dicaDia === hojeStr;

      // 09:00–11:00 UTC = janela do boletim (06:00–08:00 BRT)
      const ehJanelaBoletim = horaUTC >= 9 && horaUTC < 11;
      // 14:30–16:30 UTC = janela da dica (11:30–13:30 BRT)
      const ehJanelaDica = horaUTC >= 14 && horaUTC < 17;

      if (ehJanelaBoletim && !jaEnviouBoletim) {
        await this.enviarBoletim(hojeStr, agora);
        ultimoTipoEnviado = "boletim";
      } else if (ehJanelaDica && !jaEnviouDica) {
        await this.enviarDica(hojeStr, agora);
        ultimoTipoEnviado = "dica";
      } else {
        // Fora de janela ou já enviou hoje — decide próximo agendamento:
        // < 9 UTC: antes do boletim → agenda 09:15 UTC hoje (null → next boletim)
        // 9-13 UTC: após boletim, antes dica → agenda 15:00 UTC hoje ("boletim")
        // >= 14 UTC: após dica → agenda 09:15 UTC amanhã ("dica")
        ultimoTipoEnviado = horaUTC < 9 ? null : horaUTC < 14 ? "boletim" : "dica";
      }
    } catch (e) {
      console.error("[TelegramAgendador] erro na execução do alarm, ignorado com segurança:", e.message);
    }

    await this.state.storage.setAlarm(proximoAlarmeAgendador(agora, ultimoTipoEnviado));
  }

  async enviarBoletim(hojeStr, agora) {
    try {
      // Fetch fresh REDEMET data for the boletim; fall back to KV cache if unavailable
      let snapshotAeroportos = null;
      try {
        snapshotAeroportos = await consultarAeroportos(this.env);
        // Save to KV for observability and future fallback
        await salvarSnapshotAeroportosNoKV(this.env, snapshotAeroportos);
      } catch (e) {
        console.warn("[TelegramAgendador] REDEMET indisponível para boletim, usando cache KV:", e.message);
        snapshotAeroportos = await obterSnapshotAeroportosDoKV(this.env);
      }
      const texto = formatarBoletimAeroportos(snapshotAeroportos, agora);
      if (!texto) {
        console.warn("[TelegramAgendador] boletim aeroportos: sem dados meteorológicos disponíveis em", hojeStr);
        return;
      }
      const resultado = await publicarMensagemDiretaTelegram(this.env, texto);
      if (resultado.ok) {
        await this.state.storage.put("boletim_dia", hojeStr);
        try {
          if (this.env.SAUDE_KV) await this.env.SAUDE_KV.put("telegram_boletim_ultimo", JSON.stringify({ em: new Date().toISOString(), dia: hojeStr, dry_run: !!resultado.dryRun }));
        } catch {}
      }
      console.log("[TelegramAgendador] boletim enviado:", hojeStr, resultado.dryRun ? "(dry_run)" : "(real)");
    } catch (e) {
      console.error("[TelegramAgendador] erro ao enviar boletim:", e.message);
    }
  }

  async enviarDica(hojeStr, agora) {
    try {
      // Dia fora da cadência (a cada 2 dias): nada a enviar — registra o dia para o alarme seguir
      // adiante e NÃO mexe no registro do último ciclo (dia sem ciclo não é falha).
      if (!diaDeCicloDica(agora)) {
        await this.state.storage.put("dica_dia", hojeStr);
        await this.state.storage.put("dica_sem_ciclo", hojeStr);
        console.log(JSON.stringify({ evento: "telegram_dica_sem_ciclo", dia: hojeStr }));
        return;
      }
      // 08/11/2026: só dica VALIDADA (catálogo com fonte) e aprovada na barreira; senão, não envia.
      // Histórico real do canal antes do catálogo (t.me/s/ownewsradar): evita repetir o mesmo assunto logo
      // depois — inclusive a CIR, que saiu em 07/11 como "CIM" e foi corrigida à mão na mensagem.
      const enviadas = (await this.state.storage.get("dicas_enviadas")) || DICAS_ENVIADAS_ANTES_DO_CATALOGO;
      const escolha = await escolherDicaValidada(agora, enviadas);
      const ciclo = { em: new Date(agora).toISOString(), dia: hojeStr, escolhida: escolha.dica ? escolha.dica.id : null, tentativas: escolha.tentativas.slice(0, 8), motivo: escolha.motivo || null, enviado: false };
      if (!escolha.dica) {
        ciclo.resultado = "DICA BLOQUEADA — VALIDAÇÃO INSUFICIENTE";
        await this.state.storage.put("dica_ultimo_ciclo", ciclo);
        await this.state.storage.put("dica_dia", hojeStr); // não insiste no mesmo dia
        console.log(JSON.stringify({ evento: "telegram_dica_bloqueada", motivo: ciclo.motivo, tentativas: ciclo.tentativas.length }));
        return;
      }
      const texto = textoTelegramDica(escolha.dica);
      const resultado = await publicarMensagemDiretaTelegram(this.env, texto);
      ciclo.enviado = !!resultado.ok; ciclo.dry_run = !!resultado.dryRun;
      await this.state.storage.put("dica_ultimo_ciclo", ciclo);
      if (resultado.ok) {
        enviadas[escolha.dica.id] = agora;
        await this.state.storage.put("dicas_enviadas", enviadas);
        await this.state.storage.put("dica_dia", hojeStr);
        try {
          if (this.env.SAUDE_KV) await this.env.SAUDE_KV.put("telegram_dica_ultima", JSON.stringify({ em: new Date().toISOString(), dia: hojeStr, dry_run: !!resultado.dryRun }));
        } catch {}
      }
      console.log("[TelegramAgendador] dica enviada:", hojeStr, resultado.dryRun ? "(dry_run)" : "(real)");
    } catch (e) {
      console.error("[TelegramAgendador] erro ao enviar dica:", e.message);
    }
  }
}

async function garantirTelegramAgendadorAtivo(env) {
  try {
    if (!env.TELEGRAM_AGENDADOR_DO) return;
    const id = env.TELEGRAM_AGENDADOR_DO.idFromName("global");
    const stub = env.TELEGRAM_AGENDADOR_DO.get(id);
    await stub.fetch("https://telegram-agendador.interno/ping");
  } catch { /* nunca derruba o collector */ }
}

// ── Newsletter 1.0 — Radar da Semana (2026-10-08) ────────────────────────────
// Draft gerado todo domingo ~17:05 BRT via Durable Object alarm.
// Storage: PERGUNTE_IA_KV (compartilhado com ownews-git, prefixos nl_* isolados).

const NL_ED_KEY_PREFIX_SP = 'nl_ed:';
const NL_ED_INDEX_KEY_SP = 'nl_ed_index';

function proximoAlarmeDomingoNewsletter(agora) {
  const d = new Date(agora);
  const diaSemana = d.getUTCDay(); // 0 = domingo
  const minutosUTC = d.getUTCHours() * 60 + d.getUTCMinutes();
  let diasAte;
  if (diaSemana === 0 && minutosUTC < 20 * 60 + 5) {
    diasAte = 0;
  } else if (diaSemana === 0) {
    diasAte = 7;
  } else {
    diasAte = 7 - diaSemana;
  }
  const target = new Date(d);
  target.setUTCDate(target.getUTCDate() + diasAte);
  target.setUTCHours(20, 5, 0, 0); // 20:05 UTC = 17:05 BRT
  return target.getTime();
}

function formatPeriodoNewsletter(agora) {
  const meses = ['jan.','fev.','mar.','abr.','mai.','jun.','jul.','ago.','set.','out.','nov.','dez.'];
  const fimBRT = new Date(agora - 3 * 3600000);
  const iniBRT = new Date(agora - 3 * 3600000 - 6 * 86400000);
  const dFim = fimBRT.getUTCDate();
  const dIni = iniBRT.getUTCDate();
  const mFim = meses[fimBRT.getUTCMonth()];
  const mIni = meses[iniBRT.getUTCMonth()];
  const ano = fimBRT.getUTCFullYear();
  return iniBRT.getUTCMonth() === fimBRT.getUTCMonth()
    ? `${dIni}–${dFim} de ${mFim} de ${ano}`
    : `${dIni} de ${mIni} – ${dFim} de ${mFim} de ${ano}`;
}

async function gerarDraftNewsletter(env) {
  if (!env.PERGUNTE_IA_KV) throw new Error("PERGUNTE_IA_KV não disponível");
  const agora = Date.now();
  const hojeStr = dataBRTString(agora);
  const seteDias = new Date(agora - 7 * 86400000).toISOString();

  let index = [];
  try { index = JSON.parse(await env.PERGUNTE_IA_KV.get(NL_ED_INDEX_KEY_SP) || '[]'); } catch {}
  const existente = index.find(e => e.period_end === hojeStr && (e.status === 'draft' || e.status === 'ready'));
  if (existente) return { ok: true, existente: true, id: existente.id, slug: existente.slug };

  const resp = await fetch(
    `${env.SUPABASE_URL}/rest/v1/articles?select=id,title,summary,image_url,published_at,original_url,editorial_score,score_reason,buddy_summary,why_it_matters&status=eq.published&published_at=gte.${encodeURIComponent(seteDias)}&order=editorial_score.desc&limit=100`,
    { headers: supabaseHeaders(env) }
  );
  if (!resp.ok) throw new Error(`Supabase ${resp.status}`);
  const artigos = await resp.json();
  if (!artigos.length) return { ok: false, motivo: 'sem_artigos' };

  const pontuados = artigos.map(a => {
    let pts = Number(a.editorial_score) || 0;
    if (a.buddy_summary && a.buddy_summary.length > 50) pts += 15;
    if (a.why_it_matters && a.why_it_matters.length > 30) pts += 10;
    if (a.image_url) pts += 5;
    const cat = (a.score_reason && a.score_reason.categoria) || 'geral';
    return { ...a, _pts: pts, _cat: cat };
  }).sort((a, b) => b._pts - a._pts);

  const selecionados = [];
  const catsUsadas = new Set();
  for (const a of pontuados) {
    if (selecionados.length >= 5) break;
    if (!selecionados.length || !catsUsadas.has(a._cat) || selecionados.length < 3) {
      selecionados.push(a); catsUsadas.add(a._cat);
    } else if (selecionados.length < 5) {
      selecionados.push(a);
    }
  }
  if (!selecionados.length) return { ok: false, motivo: 'sem_candidatos' };

  const baseUrl = 'https://ownews.com.br';
  const utm = 'utm_source=newsletter&utm_medium=email&utm_campaign=radar_da_semana';
  const artUrl = id => `${baseUrl}/noticia?id=${encodeURIComponent(id)}&${utm}`;

  const mainArt = selecionados[0];
  const highlights = selecionados.slice(1);
  const comBuddy = pontuados.find(a => a.buddy_summary && a.buddy_summary.length > 50);
  const comImpacto = pontuados.find(a => a.why_it_matters && a.why_it_matters.length > 30 && (!comBuddy || a.id !== comBuddy.id));

  const sections = [];
  sections.push({ type: 'main', article_id: mainArt.id, headline: mainArt.title, summary: mainArt.summary || '', url: artUrl(mainArt.id) });
  if (highlights.length) sections.push({ type: 'highlights', items: highlights.map(a => ({ article_id: a.id, headline: a.title, summary: a.summary || '', url: artUrl(a.id) })) });
  if (comBuddy) sections.push({ type: 'buddy', article_id: comBuddy.id, headline: comBuddy.title, content: comBuddy.buddy_summary, url: artUrl(comBuddy.id) });
  if (comImpacto) sections.push({ type: 'impact', article_id: comImpacto.id, headline: comImpacto.title, content: comImpacto.why_it_matters, url: artUrl(comImpacto.id) });

  const periodo = formatPeriodoNewsletter(agora);
  const slug = `radar-da-semana-${hojeStr}`;
  const edition = {
    id: crypto.randomUUID(),
    slug,
    title: `Radar da Semana | ${periodo}`,
    subject: `Radar da Semana | ${mainArt.title.slice(0, 80)}`,
    status: 'draft',
    period_start: dataBRTString(agora - 7 * 86400000),
    period_end: hojeStr,
    opening: `${periodo} — uma semana de movimentos no offshore brasileiro. Aqui está o que realmente importou.`,
    sections,
    article_ids: selecionados.map(a => a.id),
    recipient_count: null,
    sent_at: null,
    approved_at: null,
    error_log: null,
    created_at: new Date().toISOString()
  };

  await env.PERGUNTE_IA_KV.put(`${NL_ED_KEY_PREFIX_SP}${edition.id}`, JSON.stringify(edition));
  const newIndex = [{ id: edition.id, slug: edition.slug, title: edition.title, status: edition.status, period_end: edition.period_end, sent_at: null }, ...index].slice(0, 52);
  await env.PERGUNTE_IA_KV.put(NL_ED_INDEX_KEY_SP, JSON.stringify(newIndex));

  return { ok: true, existente: false, id: edition.id, slug: edition.slug, artigos_selecionados: selecionados.length, tem_buddy: !!comBuddy, tem_impacto: !!comImpacto };
}

async function garantirNewsletterAgendadorAtivo(env) {
  try {
    if (!env.NEWSLETTER_DO) return;
    const id = env.NEWSLETTER_DO.idFromName("global");
    const stub = env.NEWSLETTER_DO.get(id);
    await stub.fetch("https://newsletter-agendador.interno/ping");
  } catch { /* nunca derruba o collector */ }
}

export class NewsletterAgendadorDO {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.pronto = this.inicializar();
  }

  async inicializar() {
    const alarmeExiste = await this.state.storage.getAlarm();
    if (!alarmeExiste) {
      await this.state.storage.setAlarm(proximoAlarmeDomingoNewsletter(Date.now()));
    }
  }

  async fetch(request) {
    await this.pronto;
    const alarme = await this.state.storage.getAlarm();
    return new Response(JSON.stringify({
      ok: true,
      tipo: "NewsletterAgendadorDO",
      proximo_alarme_ms: alarme,
      proximo_alarme_iso: alarme ? new Date(alarme).toISOString() : null
    }), { headers: { "Content-Type": "application/json" } });
  }

  async alarm() {
    const agora = Date.now();
    try {
      if (this.env.PERGUNTE_IA_KV) {
        const resultado = await gerarDraftNewsletter(this.env);
        console.log("[NewsletterAgendador] resultado:", JSON.stringify(resultado));
      }
    } catch (e) {
      console.error("[NewsletterAgendador] erro ao gerar draft:", e.message);
    }
    await this.state.storage.setAlarm(proximoAlarmeDomingoNewsletter(agora + 120000));
  }
}
