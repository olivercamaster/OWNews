#!/usr/bin/env node
/* Do Convés (2026-12-14): editoria autoral. Confere CSS versionado, lugar do bloco
 * na Home (antes do fluxo de notícias), comportamento do bloco com 1/2/3/4+
 * editoriais, texto/assinatura/aviso de opinião pessoal, rota, sitemap e
 * o limite de tamanho do Worker. */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const RAIZ = path.join(__dirname, "..");
const SRC = fs.readFileSync(path.join(RAIZ, "worker.js"), "utf8");
let pass = 0, fail = 0;
function test(nome, fn) {
  try { fn(); pass++; console.log("  ✓ " + nome); }
  catch (e) { fail++; console.log("  ✗ " + nome + "\n      " + e.message); }
}
function expect(c, msg) { if (!c) throw new Error(msg || "falhou"); }

const ini = SRC.indexOf("==== DO CONVÉS: INICIO");
const fim = SRC.indexOf("==== DO CONVÉS: FIM");
const MODULO = SRC.slice(SRC.indexOf("const DC_CSS_VERSAO", ini), SRC.lastIndexOf("/*", fim));
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
let STORIES; // ESM via require (Node ≥ 20.19/22.12); em Node mais antigo, avalia o módulo sem os "export"
try { STORIES = require(path.join(RAIZ, "do-conves", "stories.js")); }
catch (e) {
  STORIES = new Function(fs.readFileSync(path.join(RAIZ, "do-conves", "stories.js"), "utf8").replace(/^export /gm, "") +
    "\nreturn { dcTrechosStories, dcStoryHtml, dcTrechoFiel, DC_STORIES_EDICAO, DC_STORY_TIPOS };")();
}
// Capítulos em arquivo próprio: a lista vem de do-conves/episodios/index.js (gerado no build pelo preparar.mjs).
const EPS_DIR = path.join(RAIZ, "do-conves", "episodios");
const INDICE = fs.readFileSync(path.join(EPS_DIR, "index.js"), "utf8");
const carregarEp = (arq) => { try { return require(arq).default; } catch (e) { return new Function("return " + fs.readFileSync(arq, "utf8").replace(/^[\s\S]*?export default /, "").replace(/;\s*$/, ""))(); } };
const DC_EPISODIOS = [...INDICE.matchAll(/from '\.\/([a-z0-9-]+\.js)'/g)].map((m) => carregarEp(path.join(EPS_DIR, m[1])));
const COMUNIDADE = require(path.join(RAIZ, "do-conves", "comunidade.js")); // Community 1.0 (ESM via require)
const SCRIPTS = require(path.join(RAIZ, "do-conves", "scripts.js"));
const COLECAO = require(path.join(RAIZ, "do-conves", "colecao.js")); // Identidade dos Capítulos 2.0
const lib = new Function("escaparHTML", "paginaChrome", "breadcrumb", "OG_IMAGEM_PADRAO", "dcStoryHtml", "DC_EPISODIOS", "dcInteracaoHtml", "DC_ART_SCRIPT", "dcColecaoHtml", "dcCapituloRotulo", "dcNavCapitulos", "dcNumeracao", "dcOgImagem", "dcShareTopoHtml", "dcHomeHtml",
  MODULO + "\nreturn { DC_ARTIGOS, DC_NOTA, DC_BIO, DC_POSICIONAMENTO, DC_LEMA, DC_SUBLEMA, blocoDoConvesHome, renderDoConvesArtigo, renderDoConvesIndex, dcLeitura, dcOrdenados };")(
  esc, (t, d, c, u, o) => JSON.stringify({ t, d, u, o }) + c, () => "", "https://ownews.com.br/img/og-ownews.jpg", STORIES.dcStoryHtml, DC_EPISODIOS, COMUNIDADE.dcInteracaoHtml, SCRIPTS.DC_ART_SCRIPT, COLECAO.dcColecaoHtml, COLECAO.dcCapituloRotulo, COLECAO.dcNavCapitulos, COLECAO.dcNumeracao, COLECAO.dcOgImagem, COMUNIDADE.dcShareTopoHtml, COLECAO.dcHomeHtml);

test("módulo Do Convés encontrado", () => expect(ini > 0 && fim > ini && lib.DC_ARTIGOS.length >= 1));
test("CSS do Do Convés é Static Asset com versão = sha256 do arquivo", () => {
  const css = fs.readFileSync(path.join(RAIZ, "public", "css", "do-conves.css"), "utf8");
  const v = crypto.createHash("sha256").update(css).digest("hex").slice(0, 10);
  const m = SRC.match(/const DC_CSS_VERSAO = '([0-9a-f]{10})'/);
  expect(m && m[1] === v, "constante " + (m && m[1]) + " ≠ arquivo " + v);
  expect(!css.includes("<style>"));
});
test("worker.js dentro do guard de tamanho (1.760.000 B)", () => expect(Buffer.byteLength(SRC) <= 1760000, String(Buffer.byteLength(SRC))));
test("Home (Do Convés 2.0, 20/12): Minha Escala → Aeroportos → atalhos → Do Convés → Vagas → Radar → 'Aconteceu no Offshore'", () => {
  expect(SRC.includes("html = html.replace('<section class=\"ed-section vagas-home-section\" id=\"vagas-agora\" hidden></section>', blocoDoConvesHome() + '<section class=\"ed-section vagas-home-section\" id=\"vagas-agora\" hidden></section>');"), "Do Convés injetado logo acima de Vagas");
  const m = SRC.indexOf('<section class="me-bar" id="minhaEscalaHome">');
  const ae = SRC.indexOf('<section class="ops" id="aeroportos"');
  const at = SRC.indexOf('<nav class="access-row" id="accessRow"');
  const va = SRC.indexOf('<section class="ed-section vagas-home-section" id="vagas-agora" hidden>');
  const r = SRC.indexOf('<a class="central-home-cta" href="/radar-offshore" id="radarHomeCta"');
  const h = SRC.indexOf('<div class="aconteceu-head" id="aconteceuHead">');
  expect(m > 0 && ae > m && at > ae && va > at && r > va && h > r);
});
test("primeiro editorial: título, assinatura, autor e aviso de opinião pessoal", () => {
  const a = lib.DC_ARTIGOS.find((x) => x.slug === "o-offshore-nao-e-um-morango");
  expect(a && a.titulo === "O offshore não é um morango");
  expect(a.corpo.length === 43 && a.corpo[0].startsWith("Quem olha o offshore pela internet") && a.corpo[42] === "Porque o offshore não é um morango.");
  expect(a.corpo.includes("“O offshore não é um morango.”") && a.corpo.includes("“O sacrifício vem antes da vitória.”"));
  expect(lib.DC_NOTA === "Do Convés reúne relatos e reflexões de Oliver Camacam construídos a partir de sua experiência profissional offshore desde 2009. Os textos representam experiências e opiniões pessoais e não representam necessariamente o posicionamento de seu empregador.");
  const html = lib.renderDoConvesArtigo(a.slug);
  expect(html.includes("Por <b>Oliver Camacam</b>") && html.includes(lib.DC_NOTA) && html.includes('"@type":"Article"'));
  expect(html.includes('"datePublished":"2026-12-14') && !html.includes("dateModified"), "dateModified só quando houver alteração real");
  expect(lib.renderDoConvesArtigo("nao-existe") === null);
});
test("nenhum empregador é citado como responsável ou endossante", () => {
  expect(!/seadrill/i.test(MODULO));
});
test("Home: capítulo principal + 2 secundários em cards numerados + 'Explorar todos os capítulos'; sem placeholder", () => {
  expect(lib.DC_ARTIGOS.length >= 7, "os 7 capítulos publicados continuam no site (" + lib.DC_ARTIGOS.length + ")");
  const h = lib.blocoDoConvesHome();
  expect((h.match(/<article/g) || []).length === 3, "3 editoriais na Home");
  const [ult, s1, s2, ...resto] = lib.dcOrdenados();
  const p = h.slice(h.indexOf('<article class="dc-p dc-hcard">'), h.indexOf('<div class="dc-sec">'));
  expect(p.includes(esc(ult.titulo)) && (!ult.chamada || p.includes(esc(ult.chamada))) && p.includes("Por <b>Oliver Camacam</b>") && p.includes("min de leitura") && p.includes(">Ler editorial →</a>") && p.includes('class="dc-capa'), "principal = capítulo mais recente");
  if (ult.slug === "em-2019-eu-quis-abandonar-o-offshore") expect(p.includes("Eu queria deixar o offshore, abrir uma cafeteria e recomeçar. Então, tudo deu errado."), "chamada do 07");
  const sec = h.slice(h.indexOf('<div class="dc-sec">'));
  expect(sec.indexOf(esc(s1.titulo)) > 0 && sec.indexOf(esc(s2.titulo)) > sec.indexOf(esc(s1.titulo)) && resto.every((x) => !h.includes(esc(x.titulo))), "secundários = os 2 seguintes; os demais fora");
  expect(h.includes('Conteúdo autoral') && h.includes('<a class="dc-todos" href="/do-conves" data-dc="todos">Explorar todos os capítulos →</a>'), "selo + CTA");
  const nums = COLECAO.dcNumeracao(lib.DC_ARTIGOS);
  expect(h.includes('<section class="dc-home dc-home2 dc-home3"') && (h.match(/class="dc-h-num"/g) || []).length === 3 && [ult, s1, s2].every((x) => h.includes('<p class="dc-h-num">Capítulo ' + String(nums[x.slug]).padStart(2, "0") + '</p>')), "cards numerados com o número permanente");
  expect((h.match(/dc-hcard/g) || []).length === 3 && h.includes('<article class="dc-p dc-hcard">') && (h.match(/<article class="dc-s dc-hcard">/g) || []).length === 2, "1 principal + 2 secundários em cards");
  const css = fs.readFileSync(path.join(RAIZ, "public", "css", "do-conves.css"), "utf8");
  expect(css.includes("--dc-ouro:#C8A66A;--dc-ouro-claro:#D5B77D") && css.includes(".dc-home3 .dc-p{gap:0;padding:14px 14px 22px;border:1px solid var(--dc-ouro)}") && css.includes("border-left:2px solid var(--dc-ouro)"), "borda dourada no principal e linha vertical nos secundários");
  expect([ult, s1, s2].every((x) => h.includes('data-dc="' + x.chave + '"')) && h.includes('"dc_home_impressao"') && h.includes('"dc_home_clique_"'), "métricas");
  expect(!/lorem|em breve|placeholder|carousel|carrossel|swiper/i.test(h));
  expect(!/<img/.test(h), "sem foto enquanto não houver foto real autorizada");
});
test("Home com 1 editorial só: sem secundários; um mais novo vira o destaque", () => {
  const orig = lib.DC_ARTIGOS.slice();
  try {
    lib.DC_ARTIGOS.length = 0; lib.DC_ARTIGOS.push(orig[0]);
    let h = lib.blocoDoConvesHome();
    expect((h.match(/<article/g) || []).length === 1 && !h.includes('class="dc-sec"') && h.includes("dc-grade-1"), "1 editorial");
    lib.DC_ARTIGOS.push(Object.assign({}, orig[0], { slug: "teste-1", chave: "teste", titulo: "Teste 1", publicadoEm: "2027-01-01T07:00:00-03:00" }));
    h = lib.blocoDoConvesHome();
    expect(h.indexOf("Teste 1") < h.indexOf('class="dc-sec"') && h.includes("Explorar todos os capítulos"), "mais novo no destaque");
  } finally { lib.DC_ARTIGOS.length = 0; orig.forEach((x) => lib.DC_ARTIGOS.push(x)); }
});
// Textos integrais aprovados pelo Oliver (19/12/2026): qualquer alteração de uma vírgula quebra a soma.
const TEXTOS_APROVADOS = {
  "o-offshore-que-construimos-para-as-proximas-geracoes": { n: 18, sha: "0f1acd6f6667875a", destaque: "Nós, que somos mais antigos, arrumamos a cama para os mais novos deitarem.", data: "2026-12-19",
    fina: "Uma reflexão sobre a evolução da segurança offshore, o legado dos profissionais mais antigos e a responsabilidade das novas gerações." },
  "sem-o-meu-time-eu-nao-sou-ninguem": { n: 37, sha: "9161cb41edce1b5d", destaque: "Sem o meu time, eu não sou ninguém.", data: "2026-12-19",
    fina: "O que quase 18 anos de offshore me ensinaram sobre crescimento profissional, humildade e liderança." },
  "voce-tem-psicologico-para-trabalhar-offshore": { n: 51, sha: "b3ed2ee3d95d38c2", destaque: "Antes de desejar o salário de um profissional offshore, procure entender a vida que ele leva para conquistá-lo.", data: "2026-12-20",
    fina: "Antes de pensar no salário, nas folgas e nas viagens de helicóptero, conheça a realidade de quem vive embarcado." }
};
for (const [slug, ap] of Object.entries(TEXTOS_APROVADOS)) {
  test("editorial " + slug + ": texto integral preservado, autoria, destaque, SEO e JSON-LD", () => {
    const a = lib.DC_ARTIGOS.find((x) => x.slug === slug);
    expect(a, "não publicado");
    const sha = crypto.createHash("sha256").update(a.corpo.join("\n")).digest("hex").slice(0, 16);
    expect(a.corpo.length === ap.n && sha === ap.sha, "texto aprovado alterado: " + a.corpo.length + " parágrafos, sha " + sha);
    expect(a.corpo[a.corpo.length - 2] === "Bons ventos e águas tranquilas." && a.corpo[a.corpo.length - 1] === "Oliver Camacam — Um simples OffshoreWorker.");
    expect(a.destaque === ap.destaque && a.linhaFina === ap.fina && a.publicadoEm.startsWith(ap.data));
    const html = lib.renderDoConvesArtigo(slug);
    expect(html.includes("Por <b>Oliver Camacam</b>") && !/Redação OWNews/.test(html), "autoria");
    expect(html.includes('<aside class="dc-destaque" aria-label="Frase de destaque"><blockquote>“' + esc(ap.destaque) + '”</blockquote></aside>'), "frase de destaque");
    expect((html.match(/class="dc-destaque"/g) || []).length === 1, "destaque uma vez só");
    expect(html.includes('"u":"/do-conves/' + slug + '"') && html.includes('"tipo":"article"') && html.includes('"imagemUrl":"https://ownews.com.br/img/do-conves/og/' + slug + '.png?v='), "canonical / og (imagem de apresentação do capítulo)");
    expect(html.includes('"@type":"Article"') && html.includes('"datePublished":"' + ap.data) && html.includes('"name":"Oliver Camacam"') && !html.includes("dateModified"), "JSON-LD");
    expect(html.includes("Mais do Convés") && html.includes('<nav class="dc-nav-caps"') && html.includes('<a class="dc-nav-todos" href="/do-conves">'), "navegação da seção");
    expect(html.includes('"dc_leitura_"') && html.includes('"dc_compartilhar_"') && html.includes('"dc_outro_editorial_"'), "métricas de leitura/compartilhamento");
  });
}
test("Você tem psicológico: chamada, meta description, tags, link contextual e capa sem foto falsa", () => {
  const a = lib.DC_ARTIGOS.find((x) => x.slug === "voce-tem-psicologico-para-trabalhar-offshore");
  expect(a.titulo === "Você tem psicológico para trabalhar offshore?" && a.chamada === "Nem tudo é dinheiro, folga e helicóptero.");
  const meta = "Trabalhar offshore vai muito além do salário e das folgas. Oliver Camacam compartilha os desafios emocionais, familiares e profissionais da vida embarcada.";
  expect(a.metaDescricao === meta);
  expect(JSON.stringify(a.tags) === JSON.stringify(["Carreira Offshore", "Inteligência Emocional", "Vida Offshore", "Trabalho Embarcado", "Desenvolvimento Profissional"]));
  const html = lib.renderDoConvesArtigo(a.slug);
  expect(html.includes('"d":"' + meta + '"') && html.includes('"description":"' + meta + '"') && html.includes('"keywords":"Carreira Offshore, Inteligência Emocional, Vida Offshore, Trabalho Embarcado, Desenvolvimento Profissional"'), "meta + keywords");
  expect(html.includes('<a class="dc-link-texto" href="/do-conves/sem-o-meu-time-eu-nao-sou-ninguem">Ninguém é tão ruim que não possa te ensinar alguma coisa.</a>'), "link contextual");
  expect(html.includes('class="dc-capa dc-capa-tipo dc-capa-art"') && !/<img[^>]*dc-capa/.test(html), "capa tipográfica");
  expect(html.includes('<p class="dc-tags">') && (html.match(/data-dc="/g) || []).length === 3, "tags + 3 outros editoriais");
  for (const t of ["Seu táxi não é um helicóptero de luxo", "Nem todo salário offshore é extraordinário", "O psicológico também precisa estar preparado", "Você consegue conviver com pessoas diferentes?", "Antes de gastar dinheiro com cursos, reflita"]) expect(html.includes("<h2>" + esc(t) + "</h2>"), t);
  expect(!html.includes("## "));
});
test("intertítulos do próprio texto viram <h2>, sem o marcador", () => {
  const html = lib.renderDoConvesArtigo("sem-o-meu-time-eu-nao-sou-ninguem");
  for (const t of ["O trabalho de formiguinha", "Antes de chegar, aprenda a observar", "Empatia com equilíbrio", "Não espere apenas pela oportunidade"]) expect(html.includes("<h2>" + t + "</h2>"), t);
  expect(!html.includes("## "));
});
test("/do-conves: todos os editoriais, posicionamento editorial e JSON-LD da coleção", () => {
  const html = lib.renderDoConvesIndex();
  expect((html.match(/class="dc-cap-ler"/g) || []).length === lib.DC_ARTIGOS.length && html.includes(lib.DC_SUBLEMA || "Experiências reais. Reflexões sem filtro."));
  expect(lib.DC_POSICIONAMENTO.every((t) => html.includes(esc(t))) && html.includes(lib.DC_LEMA) && !/fleet deck/i.test(html), "sem Fleet Deck Supervisor (Oliver assume em janeiro)");
  expect(html.includes('"@type":"CollectionPage"') && (html.match(/"@type":"Article"/g) || []).length === lib.DC_ARTIGOS.length);
});
test("rota /do-conves, sitemap, menu e link contextual existem", () => {
  expect(SRC.includes('url.pathname === "/do-conves"') && SRC.includes('url.pathname.startsWith("/do-conves/")'));
  expect(SRC.includes('xmlUrl(base + "/do-conves"') && SRC.includes("['/do-conves', 'DO CONVÉS', 'Do Convés']"), "sitemap e menu principal");
  expect(SRC.includes('<a href="/do-conves/o-offshore-nao-e-um-morango">Do Convés: O offshore não é um morango →</a>'));
});
test("Seu amigo de embarque (21/12): texto integral, cabeçalho, realces, link, SEO e JSON-LD", () => {
  const a = lib.DC_ARTIGOS.find((x) => x.slug === "seu-amigo-de-embarque-e-realmente-seu-amigo");
  expect(a, "não publicado");
  const sha = crypto.createHash("sha256").update(a.corpo.join("\n")).digest("hex").slice(0, 16);
  expect(a.corpo.length === 46 && sha === "62b72f2fd2c2ce7e", "texto aprovado alterado: " + a.corpo.length + " parágrafos, sha " + sha);
  expect(a.titulo === "Seu amigo de embarque é realmente seu amigo?" && a.linhaFina === "Um dos maiores erros que podemos cometer na carreira é confundir amizade com responsabilidade profissional." && a.chamada === "Até onde uma amizade pode influenciar suas decisões profissionais?");
  const meta = "Oliver Camacam reflete sobre os limites entre amizade, confiança, ética e responsabilidade profissional na vida offshore.";
  expect(a.metaDescricao === meta && a.publicadoEm.startsWith("2026-12-21"));
  const html = lib.renderDoConvesArtigo(a.slug);
  expect(html.includes("Por <b>Oliver Camacam</b>") && !/Redação OWNews/.test(html), "autoria");
  expect(html.includes('<p class="dc-realce"><a class="dc-link-texto" href="/do-conves/sem-o-meu-time-eu-nao-sou-ninguem">Empatia com equilíbrio.</a></p>'), "realce 1 + link para Sem o meu time");
  expect(html.includes('<p class="dc-realce">A amizade pode caminhar ao lado do profissionalismo. Nunca acima dele.</p>'), "realce 2");
  expect(!html.includes('class="dc-destaque"'), "sem citação duplicada");
  for (const t of ["Quando a confiança se torna uma fragilidade", "Amizade não pode estar acima da justiça", "Empatia com equilíbrio", "Seu amigo está preparado para receber um não?", "A vida é feita de escolhas"]) expect(html.includes("<h2>" + esc(t) + "</h2>"), t);
  expect(html.includes('"u":"/do-conves/' + a.slug + '"') && html.includes('"tipo":"article"') && html.includes('"d":"' + meta + '"') && html.includes('"imagemUrl":"https://ownews.com.br/img/do-conves/og/' + a.slug + '.png?v='), "canonical / og / description");
  expect(html.includes('"@type":"Article"') && html.includes('"datePublished":"2026-12-21') && html.includes('"name":"Oliver Camacam"') && !html.includes("dateModified") && html.includes('"keywords":"Liderança, Amizade, Ética, Carreira, Relações interpessoais no offshore"'), "JSON-LD");
  expect((html.match(/data-dc="/g) || []).length === 3 && html.includes("Você tem psicológico") && html.includes('<a class="dc-nav-todos" href="/do-conves">'), "links para editoriais anteriores");
  expect(!/(?<!“)Seu amigo de embarque é realmente seu amigo\?<\/p>/.test(html) && !html.includes("Por Oliver Camacam | Do Convés"), "cabeçalho não duplicado no corpo");
});
test("Você quer uma promoção (22/12): texto integral, cabeçalho, realces, Home, SEO e JSON-LD", () => {
  const a = lib.DC_ARTIGOS.find((x) => x.slug === "voce-quer-uma-promocao-ou-esta-preparado-para-ela");
  expect(a && a.chave === "promocao" && a.publicadoEm.startsWith("2026-12-22") && lib.DC_ARTIGOS.filter((x) => x.slug === a.slug).length === 1, "cadastrado uma vez");
  // texto oficial integral (55 parágrafos, 5 intertítulos), começo e fim exatos
  expect(a.corpo.length === 55 && a.corpo.filter((t) => t.startsWith("## ")).length === 5, "estrutura " + a.corpo.length);
  expect(a.corpo[0] === "Eu costumo dizer uma coisa que pode parecer um pouco dura:" && a.corpo[a.corpo.length - 3] === "Bora pra cima!" && a.corpo[a.corpo.length - 1] === "Oliver Camacam — Um simples OffshoreWorker.");
  expect(crypto.createHash("sha256").update(a.corpo.join("\n")).digest("hex").slice(0, 16) === "454d77afdd1f04b4", "texto aprovado alterado");
  expect(a.titulo === "Você quer uma promoção ou está preparado para ela?" && a.linhaFina === "Existe uma grande diferença entre desejar um cargo e ter maturidade para assumir suas responsabilidades.");
  expect(lib.dcOrdenados().indexOf(a) === lib.dcOrdenados().findIndex((x) => x.slug === "em-2019-eu-quis-abandonar-o-offshore") + 1 && COLECAO.dcNumeracao(lib.DC_ARTIGOS)[a.slug] === 6, "episódio 06, logo abaixo do 07");
  const html = lib.renderDoConvesArtigo(a.slug);
  const meta = "Oliver Camacam reflete sobre ambição, ego, humildade e maturidade para assumir novas responsabilidades na carreira offshore.";
  expect(html.includes('"u":"/do-conves/' + a.slug + '"') && html.includes('"tipo":"article"') && html.includes('"d":"' + meta + '"'), "canonical / og / description");
  expect(html.includes('"@type":"Article"') && html.includes('"datePublished":"2026-12-22') && html.includes('"name":"Oliver Camacam"') && html.includes('"keywords":"Carreira offshore, Promoção, Liderança, Humildade, Maturidade profissional, Feedback"'), "JSON-LD");
  expect((html.match(/class="dc-realce"/g) || []).length === 2 && html.includes("<h2>Sozinhos, nós não somos nada</h2>") && !html.includes("## "), "realces e intertítulos");
  expect(!html.includes("Por Oliver Camacam | Do Convés") && !/>Você quer uma promoção ou está preparado para ela\?<\/p>/.test(html), "cabeçalho não duplicado no corpo");
  expect(html.includes('data-episodio="06"'), "nº do episódio nas artes");
  const tr = STORIES.dcTrechosStories(a);
  expect(JSON.stringify(tr.map((t) => [t.tipo, t.rotulo])) === JSON.stringify([["provocacao", "Provocação"], ["impacto", "Frase de impacto"], ["reflexao", "Ego e liderança"], ["aprendizado", "Desenvolvimento profissional"], ["experiencia", "Essência do editorial"]]), "5 artes do autor, na ordem");
  expect(tr[2].texto === "Ter ambição não é errado. O problema é quando esse desejo nasce do ego." && tr[4].texto.includes("\nEu preciso de você. E você precisa de mim."), "textos das artes");
});
test("Em 2019, eu quis abandonar o offshore (22/12): texto integral, cabeçalho, Home, SEO, JSON-LD e artes", () => {
  const a = lib.DC_ARTIGOS.find((x) => x.slug === "em-2019-eu-quis-abandonar-o-offshore");
  expect(a && a.chave === "recomeco" && COLECAO.dcNumeracao(lib.DC_ARTIGOS)[a.slug] === 7 && lib.DC_ARTIGOS.filter((x) => x.slug === a.slug).length === 1, "capítulo 07, cadastrado uma vez");
  expect(a.corpo.length === 81 && a.corpo.filter((t) => t.startsWith("## ")).length === 6, "estrutura " + a.corpo.length);
  expect(crypto.createHash("sha256").update(a.corpo.join("\n")).digest("hex").slice(0, 16) === "83c3aba68e890578", "texto aprovado alterado");
  // integridade: a fé do autor fica; o cenário da cafeteria segue hipotético; nenhuma empresa/pessoa nomeada
  expect(a.corpo.includes("Acredito que Deus estava interrompendo algo que poderia prejudicar a minha vida.") && a.corpo.includes("Não tenho como saber exatamente qual teria sido o resultado."));
  expect(!/petrobras|transocean|foresea|constellation|valaris|seadrill|ocyan|modec|sbm|brava/i.test(a.corpo.join(" ")), "sem empresa nomeada");
  const html = lib.renderDoConvesArtigo(a.slug);
  const meta = "Oliver Camacam conta como enfrentou o desgaste emocional, pensou em abandonar o offshore em 2019 e encontrou forças para reconstruir sua trajetória profissional.";
  expect(html.includes('"u":"/do-conves/' + a.slug + '"') && html.includes('"tipo":"article"') && html.includes('"d":"' + meta + '"'), "canonical / og / description");
  expect(html.includes('"@type":"Article"') && html.includes('"datePublished":"2026-12-22') && html.includes('"name":"Oliver Camacam"'), "JSON-LD");
  expect((html.match(/class="dc-realce"/g) || []).length === 2 && html.includes("<h2>Em 2019, tentei sair do offshore</h2>") && !html.includes("Por Oliver Camacam | Do Convés"), "realces, intertítulos, cabeçalho");
  expect(html.includes('data-episodio="07"'), "nº do episódio nas artes");
  const tr = STORIES.dcTrechosStories(a);
  expect(JSON.stringify(tr.map((t) => t.rotulo)) === JSON.stringify(["A revelação", "Vulnerabilidade", "Identificação", "Transformação", "Família"]), "5 artes do autor, na ordem: " + tr.map((t) => t.rotulo));
  expect(tr.filter((t) => t.origem === "autor").length === 1 && tr[2].origem === "autor" && tr.filter((t) => t.origem === "edicao").length === 4, "só a arte 03 é texto escrito pelo autor para a arte");
});
// "Compartilhar nos Stories" (21/12/2026)
const STORY_JS = fs.readFileSync(path.join(RAIZ, "public", "js", "do-conves-stories.js"), "utf8");
test("Stories: asset versionado pelo hash, leve e sem terceiros/capacidade inventada", () => {
  const v = crypto.createHash("sha256").update(STORY_JS).digest("hex").slice(0, 10);
  const m = SRC.match(/const DC_STORY_JS_VERSAO = '([0-9a-f]{10})'/);
  expect(m && m[1] === v, "constante " + (m && m[1]) + " ≠ arquivo " + v);
  expect(Buffer.byteLength(STORY_JS) < 24000, "peso " + Buffer.byteLength(STORY_JS));
  expect(!/https?:\/\//.test(STORY_JS.replace(/\/\*[\s\S]*?\*\//g, "")), "nenhuma URL externa no código");
  expect(!/instagram-stories:|ADD_TO_STORY|intent:\/\//.test(STORY_JS), "não simula o fluxo nativo da Meta");
  expect(STORY_JS.includes("navigator.canShare({ files: [arquivo] })") && STORY_JS.includes("c.width = W; c.height = H;") && /var W = 1080, H = 1920/.test(STORY_JS), "Web Share de arquivo + 1080×1920");
  for (const t of ["Leia o editorial completo no OWNews", "DO CONVÉS — OWNEWS", "A visão de quem vive o offshore."]) expect(STORY_JS.includes(t), t);
  for (const a of lib.DC_ARTIGOS) expect(!STORY_JS.includes(a.destaque.slice(0, 20)), "frase não pode estar fixa no JS");
  const nomes = (STORY_JS.match(/ev\('([a-z0-9_]+)/g) || []).map((x) => x.slice(4));
  expect(nomes.length >= 4 && nomes.includes("do_conves_story_share_a") && nomes.includes("do_conves_story_download_a") /* Intelligence 1.0: nº da arte no sufixo */ && nomes.every((n) => /^[a-z0-9_]{1,50}$/.test(n)), "eventos " + nomes.join(","));
});
for (const a of lib.DC_ARTIGOS) {
  test("Stories no editorial " + a.slug + ": frase cadastrada, URL exata, nasce oculto", () => {
    const html = lib.renderDoConvesArtigo(a.slug);
    expect(html.includes('<section class="dc-story" id="dcStory" hidden aria-label="Compartilhar trechos nos Stories" data-frase="' + esc(a.destaque || a.titulo) + '" data-url="https://ownews.com.br/do-conves/' + a.slug + '" data-autor="Oliver Camacam"'), "data-*");
    expect(html.includes(">Compartilhar trechos nos Stories</button>") && html.includes('src="/js/do-conves-stories.js?v=') && (html.match(/id="dcStory"/g) || []).length === 1);
    expect(!/id="share[A-Za-z]*"[^>]*dc-story/.test(html), "não colide com o rastreio de compartilhamento existente");
  });
}
test("Stories: nada na Home", () => expect(!lib.blocoDoConvesHome().includes("dcStory")));

// Stories 2.0 (21/12/2026): ≥5 artes por episódio, só trechos reais, sem cortar.
const semAspas = (t) => String(t).trim().replace(/^[“"]+|[”"]+$/g, "").trim();
const TIPOS = ["impacto", "reflexao", "experiencia", "aprendizado", "provocacao"];
for (const a of lib.DC_ARTIGOS) {
  test("Stories 2.0 " + a.slug + ": 5 trechos distintos, fiéis ao texto, um por aspecto", () => {
    const tr = STORIES.dcTrechosStories(a);
    if (process.env.DC_STORIES_VER) for (const t of tr) console.log("      [" + t.tipo + "/" + t.origem + "] " + t.texto);
    expect(tr.length >= 5, "só " + tr.length + " trechos");
    expect(new Set(tr.map((t) => t.texto)).size === tr.length, "trechos repetidos");
    expect(TIPOS.every((k) => tr.some((t) => t.tipo === k)), "faltou aspecto: " + tr.map((t) => t.tipo).join(","));
    const peloAutor = tr.filter((t) => t.origem === "edicao" || t.origem === "autor").length >= 5; // autor definiu as 5
    expect(peloAutor || tr.some((t) => t.texto === a.destaque), "a frase de destaque aprovada é uma das artes");
    const corpo = a.corpo.map(semAspas);
    for (const t of tr) {
      // Fidelidade: o trecho é a frase de destaque ou um parágrafo inteiro do corpo, letra por letra.
      // automático: parágrafo inteiro; edição: cada frase existe, letra por letra, no título/texto aprovado
      // "autor": frase escrita pelo próprio autor para a arte; só com fonte registrada na curadoria
      if (t.origem === "autor") { expect((a.stories || STORIES.DC_STORIES_EDICAO[a.slug] || []).some((f) => f.doAutor && f.fonte && f.texto === t.texto), "texto do autor sem fonte: " + t.texto); continue; }
      expect(t.origem === "edicao" ? STORIES.dcTrechoFiel(a, t.texto) : (t.texto === a.destaque || corpo.includes(t.texto)), "trecho inventado/alterado: " + t.texto);
      expect(!/^## /.test(t.texto) && !/^(Bons ventos|Oliver Camacam)/.test(t.texto) && !/:$/.test(t.texto), "trecho impróprio: " + t.texto);
      expect(t.texto.length <= 280, "longo demais para a arte: " + t.texto.length);
    }
    const html = lib.renderDoConvesArtigo(a.slug);
    const m = html.match(/data-trechos="([^"]*)"/);
    const json = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&"));
    expect(json.length === tr.length && json.every((x, i) => x[0] === tr[i].tipo && x[2] === tr[i].texto), "data-trechos = seleção");
    expect(html.includes('data-acao="zip"') && html.includes('data-acao="baixar"') && html.includes('data-acao="share"') && html.includes('data-acao="copiar"') && html.includes("dc-story-trilho"), "galeria completa");
  });
}
test("Stories 2.0: troca editorial (campo stories) entra primeiro; trecho inexistente é ignorado", () => {
  const a = lib.DC_ARTIGOS[0];
  const fixo = semAspas(a.corpo.find((p) => !/^## /.test(p) && semAspas(p).length > 60 && semAspas(p).length < 200 && semAspas(p) !== a.destaque));
  expect(Object.keys(STORIES.DC_STORIES_EDICAO).every((k) => lib.DC_ARTIGOS.some((x) => x.slug === k)), "slug da curadoria existe");
  const tr = STORIES.dcTrechosStories(Object.assign({}, a, { stories: [{ tipo: "aprendizado", texto: fixo }, "Frase que o autor nunca escreveu."] }));
  expect(tr.some((t) => t.tipo === "aprendizado" && t.texto === fixo && t.origem === "edicao"), "fixado entrou");
  expect(!tr.some((t) => t.texto.includes("nunca escreveu")), "inventado barrado");
  expect(tr.length >= 5 && tr[0].texto === a.destaque);
  for (const x of lib.DC_ARTIGOS) for (const f of x.stories || STORIES.DC_STORIES_EDICAO[x.slug] || []) {
    const t = semAspas(typeof f === "string" ? f : f.texto);
    expect(STORIES.dcTrechosStories(x).some((y) => y.texto === t && (y.origem === "edicao" || (y.origem === "autor" && f.doAutor && f.fonte))), "trecho fixado inválido em " + x.slug + ": " + t);
  }
});
test("Stories 2.0: episódio novo ganha 5 artes sem configuração extra", () => {
  const corpo = ["Comecei embarcado em 2009 e aprendi que segurança é atitude de todo dia.", "## Sobre o time", "Precisamos compreender que ninguém trabalha sozinho no mar.",
    "Aprendi com os bons exemplos e também com os maus exemplos de liderança.", "O respeito é o que sustenta uma equipe em quatorze dias de embarque.", "Você já parou para pensar no que deixa para quem chega depois?", "Bons ventos e águas tranquilas."];
  const tr = STORIES.dcTrechosStories({ slug: "x", titulo: "X", destaque: "Ninguém trabalha sozinho no mar.", corpo });
  expect(tr.length >= 5 && TIPOS.every((k) => tr.some((t) => t.tipo === k)), tr.map((t) => t.tipo).join(","));
});

// ===== Identidade dos Capítulos 2.0 (23/12/2026) =====
const ESPERADO = { "o-offshore-nao-e-um-morango": 1, "o-offshore-que-construimos-para-as-proximas-geracoes": 2, "sem-o-meu-time-eu-nao-sou-ninguem": 3,
  "voce-tem-psicologico-para-trabalhar-offshore": 4, "seu-amigo-de-embarque-e-realmente-seu-amigo": 5, "voce-quer-uma-promocao-ou-esta-preparado-para-ela": 6, "em-2019-eu-quis-abandonar-o-offshore": 7 };
test("capítulos: numeração permanente = ordem cronológica original, sem buracos nem repetição", () => {
  const num = COLECAO.dcNumeracao(lib.DC_ARTIGOS);
  for (const [slug, n] of Object.entries(ESPERADO)) expect(num[slug] === n, slug + " = " + num[slug] + " (esperado " + n + ")");
  const ns = Object.values(num).sort((x, y) => x - y);
  expect(ns.every((n, i) => n === i + 1), "1..N contínuo: " + ns);
  const cron = lib.DC_ARTIGOS.slice().sort((a, b) => a.publicadoEm.localeCompare(b.publicadoEm)).map((a) => num[a.slug]);
  expect(cron.every((n, i) => n === i + 1), "segue a data de publicação: " + cron);
});
test("publicação: capítulos 01–07 com número fixo; capítulo novo com tema válido e sem data retroativa", () => {
  const ultimoFixo = lib.DC_ARTIGOS.filter((a) => COLECAO.DC_CAPITULOS[a.slug]).map((a) => a.publicadoEm).sort().pop();
  for (const a of lib.DC_ARTIGOS) {
    if (COLECAO.DC_CAPITULOS[a.slug]) { expect(COLECAO.DC_CATEGORIAS[a.slug] || COLECAO.DC_TEMAS.includes(a.categoria), "sem categoria: " + a.slug); continue; }
    expect(COLECAO.DC_TEMAS.includes(a.categoria), a.slug + ": falta o campo categoria (um destes: " + COLECAO.DC_TEMAS.join(", ") + ")");
    expect(new Date(a.publicadoEm) >= new Date(ultimoFixo), a.slug + ": data retroativa renumeraria capítulos — use a data real de publicação");
  }
  const num = Object.values(COLECAO.dcNumeracao(lib.DC_ARTIGOS)).sort((x, y) => x - y);
  expect(num.every((n, i) => n === i + 1), "números contínuos e sem repetição: " + num);
  expect(new Set(Object.values(COLECAO.DC_CAPITULOS)).size === Object.keys(COLECAO.DC_CAPITULOS).length, "número repetido");
});
test("publicação: do-conves/episodios/index.js lista exatamente os arquivos da pasta (gerado no build)", () => {
  const arqs = fs.readdirSync(EPS_DIR).filter((f) => /^[a-z0-9-]+\.js$/.test(f) && f !== "index.js").sort();
  expect(JSON.stringify([...INDICE.matchAll(/from '\.\/([a-z0-9-]+\.js)'/g)].map((m) => m[1])) === JSON.stringify(arqs), "rode o build (bash tests/run_all.sh)");
  expect(SRC.includes("import DC_EPISODIOS from './do-conves/episodios/index.js'") && SRC.includes("...DC_EPISODIOS"), "worker importa a lista, não arquivo por arquivo");
});
test("publicação: capítulo novo ganha tudo sozinho — número, tema, pergunta, 5 artes, OG, metadados, navegação", () => {
  const ep = { slug: "capitulo-de-teste", chave: "teste", titulo: "Um título de teste para o capítulo oito", linhaFina: "Linha fina de teste.", categoria: "Carreira",
    tags: ["Carreira offshore"], publicadoEm: "2099-12-31T08:00:00-03:00", destaque: "A frase de destaque de teste.",
    corpo: ["Primeiro parágrafo de teste com uma frase.", "Segundo parágrafo, outra frase de teste.", "Terceiro parágrafo de teste aqui.", "Quarto parágrafo de teste também.", "Quinto parágrafo final de teste."] };
  const n = lib.DC_ARTIGOS.length + 1, nn = String(n).padStart(2, "0"), ultimo = lib.dcOrdenados()[0];
  const nAnt = String(COLECAO.dcNumeracao(lib.DC_ARTIGOS)[ultimo.slug]).padStart(2, "0");
  lib.DC_ARTIGOS.push(ep);
  try {
    const h = lib.renderDoConvesArtigo(ep.slug);
    expect(h.includes('<span class="dc-cap-num">Capítulo ' + nn + '</span><span class="dc-cap-cat">Carreira</span>'), "próximo número + tema");
    expect(h.includes('data-episodio="' + nn + '"') && (JSON.parse(esc(h.match(/data-trechos="([^"]+)"/)[1]).replace(/&amp;quot;/g, '"').replace(/&quot;/g, '"')).length >= 5), "5 artes para Stories");
    expect(h.includes("Depois de ler “Um título de teste para o capítulo oito”"), "pergunta da Conversa de Convés");
    expect(h.includes('"imagemUrl":"https://ownews.com.br/img/do-conves/og/capitulo-de-teste.png?v=') && h.includes('"u":"/do-conves/capitulo-de-teste"') && h.includes('"tipo":"article"'), "OG + canonical");
    expect(h.includes('data-acao="compartilhar-topo"') && h.includes('data-acao="compartilhar"') && h.includes('data-url="https://ownews.com.br/do-conves/capitulo-de-teste"'), "compartilhar história completa");
    expect(h.includes("← Anterior · Capítulo " + nAnt) && h.includes("Ver todos os " + lib.DC_ARTIGOS.length + " capítulos"), "navegação");
    expect(lib.renderDoConvesArtigo(ultimo.slug).includes("Próximo → · Capítulo " + nn), "o anterior passa a apontar para o novo");
    const idx = lib.renderDoConvesIndex();
    expect(idx.includes("<b>" + n + "</b> capítulos publicados") && idx.indexOf('data-ep="capitulo-de-teste"') < idx.indexOf('data-ep="' + ultimo.slug + '"'), "coleção: total + o novo primeiro");
    expect(lib.dcOrdenados()[0].slug === ep.slug, "inteligência/Command Center recebem a lista ordenada com o novo capítulo");
    const a1 = COLECAO.dcOgImagem(ep, n), a2 = COLECAO.dcOgImagem(Object.assign({}, ep, { titulo: ep.titulo + "!" }), n);
    expect(a1 !== a2, "título editado → nova URL de imagem (as redes buscam a prévia nova)");
  } finally { lib.DC_ARTIGOS.pop(); }
});
test("capítulos: novo episódio recebe o próximo número sozinho; data retroativa não renumera os antigos", () => {
  const novo = { slug: "capitulo-futuro", titulo: "X", publicadoEm: "2027-01-10T08:00:00-03:00" };
  const antigo = { slug: "data-retroativa", titulo: "Y", publicadoEm: "2026-01-01T08:00:00-03:00" };
  const num = COLECAO.dcNumeracao(lib.DC_ARTIGOS.concat([novo, antigo]));
  const N = lib.DC_ARTIGOS.length; // novo e retroativo entram depois de todos os publicados, na ordem de cadastro da data
  expect(num["capitulo-futuro"] === N + 2 && num["data-retroativa"] === N + 1, JSON.stringify(num));
  for (const [slug, n] of Object.entries(ESPERADO)) expect(num[slug] === n, "renumerou " + slug);
});
test("/do-conves: 7 cards numerados, total real, ordem padrão do mais recente e destaque no 1º", () => {
  const html = lib.renderDoConvesIndex();
  const nums = [...html.matchAll(/<li class="dc-cap[^"]*" data-ep="[^"]+" data-n="(\d+)"/g)].map((m) => m[1]);
  const N = lib.DC_ARTIGOS.length, desc = Array.from({ length: N }, (_, i) => String(N - i).padStart(2, "0"));
  expect(nums.join(",") === desc.join(",") && nums.slice(-7).join(",") === "07,06,05,04,03,02,01", "ordem: " + nums);
  expect(html.includes("<b>" + N + "</b> capítulos publicados"), "total real no cabeçalho");
  expect((html.match(/dc-cap-destaque/g) || []).length === 1 && html.includes('<li class="dc-cap dc-cap-destaque" data-ep="' + lib.dcOrdenados()[0].slug + '"'), "destaque só no mais recente");
  expect((html.match(/class="dc-cap-selo"/g) || []).length === 1, "selo só no mais recente");
  expect((html.match(/<span class="dc-cap-marca" aria-hidden="true">\d\d<\/span>/g) || []).length === N, "marca-d'água numérica decorativa");
  expect((html.match(/Por <b>Oliver Camacam<\/b>/g) || []).length === N && (html.match(/min de leitura/g) || []).length === N, "autor, data e leitura em cada card");
  for (const a of lib.DC_ARTIGOS) expect(html.includes(">" + esc(a.titulo) + "</a></h2>") && html.includes(esc(a.linhaFina)) && html.includes('href="/do-conves/' + a.slug + '"'), "título/resumo/URL intactos: " + a.slug);
  expect(!/data-cont="[^"]+" href="[^"]+">/.test(html) || (html.match(/data-cont="[^"]+" href="[^"]+" hidden>/g) || []).length === 2 * N, "contadores nascem ocultos (nunca 0)");
  expect(html.includes('"u":"/do-conves"'), "canonical continua /do-conves");
  expect(html.includes('<span aria-current="true">Mais recentes</span>') && html.includes('href="/do-conves?ordem=primeiro" rel="nofollow"'), "ordenação discreta");
});
test("/do-conves?ordem=primeiro: do capítulo 01 ao 07, sem card gigante, mesma canonical", () => {
  const html = lib.renderDoConvesIndex("primeiro");
  const nums = [...html.matchAll(/data-n="(\d+)"/g)].map((m) => m[1]);
  expect(nums.join(",") === Array.from({ length: lib.DC_ARTIGOS.length }, (_, i) => String(i + 1).padStart(2, "0")).join(","), "ordem: " + nums);
  expect(!html.includes("dc-cap-destaque") && (html.match(/class="dc-cap-selo"/g) || []).length === 1, "selo continua no mais recente");
  expect(html.includes('"u":"/do-conves"') && html.includes('<span aria-current="true">Desde o primeiro capítulo</span>'));
});
test("selo: 'Novo capítulo' até 7 dias, depois 'Último capítulo'", () => {
  const h = { esc, url: (a) => "/do-conves/" + a.slug, data: () => "d", leitura: () => 5, autor: "Oliver Camacam", cab: "", autorBloco: "" };
  const ult = Date.parse(lib.dcOrdenados()[0].publicadoEm);
  expect(COLECAO.dcColecaoHtml(lib.DC_ARTIGOS, null, ult + 2 * 864e5, h).includes(">Novo capítulo<"));
  expect(COLECAO.dcColecaoHtml(lib.DC_ARTIGOS, null, ult + 9 * 864e5, h).includes(">Último capítulo<"));
});
test("editorial: identificação do capítulo e navegação anterior / próximo / todos", () => {
  const meio = lib.renderDoConvesArtigo("voce-tem-psicologico-para-trabalhar-offshore");
  expect(meio.includes('<span class="dc-cap-num">Capítulo 04</span><span class="dc-cap-cat">Vida embarcada</span>'), "rótulo no topo");
  expect(meio.includes('href="/do-conves/sem-o-meu-time-eu-nao-sou-ninguem" data-dcnav="meu_time" rel="prev"><span class="dc-nav-rot">← Anterior · Capítulo 03</span>'), "anterior = 03");
  expect(meio.includes('href="/do-conves/seu-amigo-de-embarque-e-realmente-seu-amigo" data-dcnav="amigo" rel="next"><span class="dc-nav-rot">Próximo → · Capítulo 05</span>'), "próximo = 05");
  expect(meio.includes('>Ver todos os ' + lib.DC_ARTIGOS.length + ' capítulos</a>'));
  const p1 = lib.renderDoConvesArtigo("o-offshore-nao-e-um-morango"), p7 = lib.renderDoConvesArtigo("em-2019-eu-quis-abandonar-o-offshore");
  expect(p1.includes("Este é o primeiro capítulo") && !p1.includes('rel="prev"') && p1.includes("Capítulo 02</span>"), "cap. 01 sem anterior");
  expect(p7.includes("← Anterior · Capítulo 06") && (lib.DC_ARTIGOS.length === 7 ? p7.includes("Este é o capítulo mais recente") && !p7.includes('rel="next"') : p7.includes("Próximo → · Capítulo 08")), "cap. 07: anterior 06; próximo só quando houver o 08");
  const pu = lib.renderDoConvesArtigo(lib.dcOrdenados()[0].slug);
  expect(pu.includes("Este é o capítulo mais recente") && !pu.includes('rel="next"'), "o mais recente sem próximo");
  for (const slug of Object.keys(ESPERADO)) {
    const html = lib.renderDoConvesArtigo(slug);
    expect(html.includes('id="dcInteracao"') && html.includes('id="conversa"') && html.includes('data-episodio="' + String(ESPERADO[slug]).padStart(2, "0") + '"'), "comunidade + Stories com o número permanente: " + slug);
  }
});
test("Stories: rótulo 'Capítulo NN' nas artes, sem mudar o resto do layout aprovado", () => {
  const js = fs.readFileSync(path.join(RAIZ, "public", "js", "do-conves-stories.js"), "utf8");
  expect(js.includes("'Capítulo ' + episodio + ' · “'") && !js.includes("'Episódio ' + episodio"));
});
test("coleção: JS versionado = sha256 do arquivo e sem innerHTML", () => {
  const js = fs.readFileSync(path.join(RAIZ, "public", "js", "do-conves-colecao.js"), "utf8");
  expect(COLECAO.DC_COLECAO_JS_VERSAO === crypto.createHash("sha256").update(js).digest("hex").slice(0, 10), "versão");
  expect(!/innerHTML|insertAdjacentHTML|document\.write/.test(js), "só textContent");
});
// Compartilhar (23/12/2026 — leitor: "tentei compartilhar a sua história de vida mas só vem pedaços pequenos")
test("compartilhar: 'história completa' (link) no início e no fim, separada dos 'trechos nos Stories'", () => {
  for (const slug of Object.keys(ESPERADO)) {
    const h = lib.renderDoConvesArtigo(slug);
    const cab = h.slice(h.indexOf('<div class="dc-cab">'), h.indexOf('<div class="dc-corpo">'));
    expect(cab.includes('data-acao="compartilhar-topo"') && cab.includes(">Compartilhar história completa</span>") && cab.includes('href="#dcStory" data-acao="stories">ou trechos nos Stories</a>'), slug + ": topo (antes do texto)");
    expect(cab.indexOf('class="dc-meta"') < cab.indexOf("dc-share-topo"), slug + ": logo abaixo de autor/data");
    const fim = h.slice(h.indexOf('id="dcInteracao"'), h.indexOf('id="conversa"'));
    expect(fim.includes(">Compartilhar a história completa</h2>") && fim.includes('data-acao="compartilhar"') && fim.includes(">Compartilhar história completa</span>"), slug + ": fim");
    expect(/<div class="dc-share" id="dcShare">/.test(fim), slug + ": canais à vista no fim (sem 'hidden')");
    for (const c of ['data-canal="whatsapp"', 'data-canal="telegram"', 'data-canal="facebook"', 'data-canal="linkedin"', 'data-canal="copiar"']) expect(h.split(c).length - 1 === 2, slug + ": " + c + " no topo e no fim");
    expect(h.split('data-acao="compartilhar"').length === 2 && !fim.includes('data-acao="stories"') && !h.includes("Mais opções"), slug + ": um botão por função");
    const st = h.slice(h.indexOf('id="dcStory"'));
    expect(st.includes(">Compartilhar trechos nos Stories</button>") && st.includes("<b>trechos</b> reais deste capítulo") && st.includes('data-dc-completo>Compartilhar história completa</a>') && st.includes(">Copiar link do capítulo</button>"), slug + ": Stories = trechos, com atalho para a história completa");
    expect((h.match(/class="dc-story-fig|data-trechos=/g) || []).length >= 1 && !/Compartilhar nos Stories/.test(h), slug + ": nomes antigos fora");
  }
});
test("compartilhar: imagem de apresentação 1200×630 (PNG < 300 KB) gerada no build para todo capítulo", () => {
  const num = COLECAO.dcNumeracao(lib.DC_ARTIGOS);
  for (const a of lib.DC_ARTIGOS) {
    const f = path.join(RAIZ, "public", "img", "do-conves", "og", a.slug + ".png");
    expect(fs.existsSync(f), "falta " + f + " — o build (tests/run_all.sh → do-conves/publicacao/preparar.mjs) gera");
    const b = fs.readFileSync(f);
    expect(b.readUInt32BE(0) === 0x89504e47 && b.readUInt32BE(16) === 1200 && b.readUInt32BE(20) === 630 && b.length < 300 * 1024, a.slug + ": " + b.readUInt32BE(16) + "x" + b.readUInt32BE(20) + " " + b.length + " B");
    expect(COLECAO.dcOgImagem(a, num[a.slug]).startsWith("https://ownews.com.br/img/do-conves/og/" + a.slug + ".png?v="));
  }
  expect(SRC.includes("dcOgImagem(a, dcNumeracao(DC_ARTIGOS)[a.slug])"), "og:image e JSON-LD usam a imagem do capítulo");
  expect(fs.readFileSync(path.join(RAIZ, "tests", "run_all.sh"), "utf8").indexOf("do-conves/publicacao/preparar.mjs") < fs.readFileSync(path.join(RAIZ, "tests", "run_all.sh"), "utf8").indexOf("for t in tests/"), "preparar roda antes dos testes e do deploy");
});
test("compartilhar: sempre a URL canônica; eventos e Stories preservados; barra genérica oculta só com o bloco ativo", () => {
  const js = fs.readFileSync(path.join(RAIZ, "public", "js", "do-conves-comunidade.js"), "utf8");
  for (const c of ["wa.me/?text=' + encodeURIComponent(texto + ' ' + URL_C)", "t.me/share/url?url=' + encodeURIComponent(URL_C)", "sharer.php?u=' + encodeURIComponent(URL_C)", "share-offsite/?url=' + encodeURIComponent(URL_C)", "navigator.share({ title: TITULO, text: texto, url: URL_C })"]) expect(js.includes(c), c);
  expect(!/navigator\.share\(\{\s*files/.test(js) && !/location\.href/.test(js), "história completa nunca manda arte nem URL da barra");
  for (const e of ["'dc_share_intencao_' + canal", "'dc_share_copiado'", "'dc_share_nativo_concluido'", "'dc_share_abrir'", "'dc_stories_abrir'", "compartilhado_whatsapp", "compartilhado_telegram", "compartilhado_facebook", "compartilhado_copiar"]) expect(js.includes(e), "evento " + e);
  const sj = fs.readFileSync(path.join(RAIZ, "public", "js", "do-conves-stories.js"), "utf8");
  for (const e of ["do_conves_story_share_a", "do_conves_story_share_ok_a", "do_conves_story_download_a", "do_conves_story_zip", "do_conves_story_open_"]) expect(sj.includes(e), "Stories: " + e);
  const css = fs.readFileSync(path.join(RAIZ, "public", "css", "do-conves.css"), "utf8");
  expect(css.includes(".hub-main:has(.dc-interacao:not([hidden]))>.compartilhar-bloco{display:none}"), "barra genérica");
});
console.log("\n" + pass + " passaram, " + fail + " falharam");
process.exit(fail ? 1 : 0);
