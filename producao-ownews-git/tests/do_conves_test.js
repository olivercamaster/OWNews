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
const lib = new Function("escaparHTML", "paginaChrome", "breadcrumb", "OG_IMAGEM_PADRAO",
  MODULO + "\nreturn { DC_ARTIGOS, DC_NOTA, DC_BIO, DC_POSICIONAMENTO, DC_LEMA, DC_SUBLEMA, blocoDoConvesHome, renderDoConvesArtigo, renderDoConvesIndex, dcLeitura };")(
  esc, (t, d, c, u, o) => JSON.stringify({ t, d, u, o }) + c, () => "", "https://ownews.com.br/img/og-ownews.jpg");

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
test("Home (Do Convés 2.0): destaque principal + 2 secundários + 'Ver todos os editoriais'; sem placeholder", () => {
  expect(lib.DC_ARTIGOS.length === 5, "esperado 5 editoriais no site, há " + lib.DC_ARTIGOS.length);
  const h = lib.blocoDoConvesHome();
  expect((h.match(/<article/g) || []).length === 3, "3 editoriais na Home");
  const p = h.slice(h.indexOf('<article class="dc-p">'), h.indexOf('<div class="dc-sec">'));
  expect(p.includes("Seu amigo de embarque é realmente seu amigo?") && p.includes("Até onde uma amizade pode influenciar suas decisões profissionais?") && p.includes("Por <b>Oliver Camacam</b>") && p.includes("min de leitura") && p.includes(">Ler editorial →</a>") && p.includes('class="dc-capa'), "principal: título, chamada, autor, leitura, capa, CTA");
  const sec = h.slice(h.indexOf('<div class="dc-sec">'));
  expect(sec.indexOf("Você tem psicológico para trabalhar offshore?") > 0 && sec.indexOf("Sem o meu time") > sec.indexOf("Você tem psicológico") && !h.includes("O offshore que construímos") && !h.includes("O offshore não é um morango"), "secundários: Você tem psicológico, Sem o meu time");
  expect(h.includes('Conteúdo autoral') && h.includes('<a class="dc-todos" href="/do-conves" data-dc="todos">Ver todos os editoriais →</a>'), "selo + CTA");
  expect(h.includes('data-dc="amigo"') && h.includes('"dc_home_impressao"') && h.includes('"dc_home_clique_"'), "métricas");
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
    expect(h.indexOf("Teste 1") < h.indexOf('class="dc-sec"') && h.includes("Ver todos os editoriais"), "mais novo no destaque");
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
    expect(html.includes('"u":"/do-conves/' + slug + '"') && html.includes('"tipo":"article"') && html.includes('og-ownews.jpg'), "canonical / og");
    expect(html.includes('"@type":"Article"') && html.includes('"datePublished":"' + ap.data) && html.includes('"name":"Oliver Camacam"') && !html.includes("dateModified"), "JSON-LD");
    expect(html.includes("Mais do Convés") && html.includes('<a class="dc-voltar" href="/do-conves">← Voltar ao Do Convés</a>'), "navegação da seção");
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
test("/do-conves: 5 editoriais, posicionamento editorial e JSON-LD da coleção", () => {
  const html = lib.renderDoConvesIndex();
  expect((html.match(/class="dc-ler"/g) || []).length === 5 && html.includes(lib.DC_SUBLEMA || "Experiências reais. Reflexões sem filtro."));
  expect(lib.DC_POSICIONAMENTO.every((t) => html.includes(esc(t))) && html.includes(lib.DC_LEMA) && !/fleet deck/i.test(html), "sem Fleet Deck Supervisor (Oliver assume em janeiro)");
  expect(html.includes('"@type":"CollectionPage"') && (html.match(/"@type":"Article"/g) || []).length === 5);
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
  expect(html.includes('"u":"/do-conves/' + a.slug + '"') && html.includes('"tipo":"article"') && html.includes('"d":"' + meta + '"') && html.includes('og-ownews.jpg'), "canonical / og / description");
  expect(html.includes('"@type":"Article"') && html.includes('"datePublished":"2026-12-21') && html.includes('"name":"Oliver Camacam"') && !html.includes("dateModified") && html.includes('"keywords":"Liderança, Amizade, Ética, Carreira, Relações interpessoais no offshore"'), "JSON-LD");
  expect((html.match(/data-dc="/g) || []).length === 3 && html.includes("Você tem psicológico") && html.includes('<a class="dc-voltar" href="/do-conves">'), "links para editoriais anteriores");
  expect(!/(?<!“)Seu amigo de embarque é realmente seu amigo\?<\/p>/.test(html) && !html.includes("Por Oliver Camacam | Do Convés"), "cabeçalho não duplicado no corpo");
});
// "Compartilhar nos Stories" (21/12/2026)
const STORY_JS = fs.readFileSync(path.join(RAIZ, "public", "js", "do-conves-stories.js"), "utf8");
test("Stories: asset versionado pelo hash, leve e sem terceiros/capacidade inventada", () => {
  const v = crypto.createHash("sha256").update(STORY_JS).digest("hex").slice(0, 10);
  const m = SRC.match(/const DC_STORY_JS_VERSAO = '([0-9a-f]{10})'/);
  expect(m && m[1] === v, "constante " + (m && m[1]) + " ≠ arquivo " + v);
  expect(Buffer.byteLength(STORY_JS) < 12000, "peso " + Buffer.byteLength(STORY_JS));
  expect(!/https?:\/\//.test(STORY_JS.replace(/\/\*[\s\S]*?\*\//g, "")), "nenhuma URL externa no código");
  expect(!/instagram-stories:|ADD_TO_STORY|intent:\/\//.test(STORY_JS), "não simula o fluxo nativo da Meta");
  expect(STORY_JS.includes("navigator.canShare({ files: [arquivo] })") && STORY_JS.includes("c.width = W; c.height = H;") && /var W = 1080, H = 1920/.test(STORY_JS), "Web Share de arquivo + 1080×1920");
  for (const t of ["Leia o editorial completo no OWNews", "DO CONVÉS — OWNEWS", "A visão de quem vive o offshore."]) expect(STORY_JS.includes(t), t);
  for (const a of lib.DC_ARTIGOS) expect(!STORY_JS.includes(a.destaque.slice(0, 20)), "frase não pode estar fixa no JS");
  const nomes = (STORY_JS.match(/ev\('([a-z0-9_]+)/g) || []).map((x) => x.slice(4));
  expect(nomes.length >= 4 && nomes.includes("do_conves_story_share") && nomes.every((n) => /^[a-z0-9_]{1,50}$/.test(n)), "eventos " + nomes.join(","));
});
for (const a of lib.DC_ARTIGOS) {
  test("Stories no editorial " + a.slug + ": frase cadastrada, URL exata, nasce oculto", () => {
    const html = lib.renderDoConvesArtigo(a.slug);
    expect(html.includes('<section class="dc-story" id="dcStory" hidden aria-label="Compartilhar nos Stories" data-frase="' + esc(a.destaque || a.titulo) + '" data-url="https://ownews.com.br/do-conves/' + a.slug + '" data-autor="Oliver Camacam"'), "data-*");
    expect(html.includes(">Compartilhar nos Stories</button>") && html.includes('src="/js/do-conves-stories.js?v=') && (html.match(/id="dcStory"/g) || []).length === 1);
    expect(!/id="share[A-Za-z]*"[^>]*dc-story/.test(html), "não colide com o rastreio de compartilhamento existente");
  });
}
test("Stories: nada na Home", () => expect(!lib.blocoDoConvesHome().includes("dcStory")));
console.log("\n" + pass + " passaram, " + fail + " falharam");
process.exit(fail ? 1 : 0);
