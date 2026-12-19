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
  MODULO + "\nreturn { DC_ARTIGOS, DC_NOTA, DC_BIO, DC_POSICIONAMENTO, DC_LEMA, blocoDoConvesHome, renderDoConvesArtigo, renderDoConvesIndex, dcLeitura };")(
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
test("Home (19/12, posição final): Minha Escala → Aeroportos → atalhos → Do Convés → Radar → 'Aconteceu no Offshore'", () => {
  expect(/html = html\.replace\('<a class="central-home-cta" href="\/radar-offshore" id="radarHomeCta"', blocoDoConvesHome\(\) \+/.test(SRC));
  const m = SRC.indexOf('<section class="me-bar" id="minhaEscalaHome">');
  const ae = SRC.indexOf('<section class="ops" id="aeroportos"');
  const at = SRC.indexOf('<nav class="access-row" id="accessRow"');
  const r = SRC.indexOf('<a class="central-home-cta" href="/radar-offshore" id="radarHomeCta"');
  const h = SRC.indexOf('<div class="aconteceu-head" id="aconteceuHead">');
  expect(m > 0 && ae > m && at > ae && r > at && h > r);
});
test("primeiro editorial: título, assinatura, autor e aviso de opinião pessoal", () => {
  const a = lib.DC_ARTIGOS.find((x) => x.slug === "o-offshore-nao-e-um-morango");
  expect(a && a.titulo === "O offshore não é um morango");
  expect(a.corpo.length === 43 && a.corpo[0].startsWith("Quem olha o offshore pela internet") && a.corpo[42] === "Porque o offshore não é um morango.");
  expect(a.corpo.includes("“O offshore não é um morango.”") && a.corpo.includes("“O sacrifício vem antes da vitória.”"));
  expect(lib.DC_NOTA === "Do Convés reúne relatos e reflexões de Oliver Camacam construídos a partir de sua experiência profissional offshore desde 2009. Os textos representam experiências e opiniões pessoais.");
  const html = lib.renderDoConvesArtigo(a.slug);
  expect(html.includes("Por <b>Oliver Camacam</b>") && html.includes(lib.DC_NOTA) && html.includes('"@type":"Article"'));
  expect(html.includes('"datePublished":"2026-12-14') && !html.includes("dateModified"), "dateModified só quando houver alteração real");
  expect(lib.renderDoConvesArtigo("nao-existe") === null);
});
test("nenhum empregador é citado como responsável ou endossante", () => {
  expect(!/seadrill/i.test(MODULO));
});
test("3 editoriais publicados: Home com os 3, mais recente maior; sem 'Ver todos' e sem placeholder", () => {
  expect(lib.DC_ARTIGOS.length === 3, "esperado 3 editoriais, há " + lib.DC_ARTIGOS.length);
  const h = lib.blocoDoConvesHome();
  expect(h.includes('class="dc-n3"') && (h.match(/<article/g) || []).length === 3 && !h.includes("Ver todos") && !/lorem|em breve|placeholder/i.test(h));
  const i1 = h.indexOf("Sem o meu time"), i2 = h.indexOf("O offshore que construímos"), i3 = h.indexOf("O offshore não é um morango");
  expect(i1 > 0 && i2 > i1 && i3 > i2, "ordem por publicação, mais recente primeiro");
});
test("1, 2 e 4+ editoriais: layout cresce sozinho; mostra os 3 mais recentes + CTA", () => {
  const orig = lib.DC_ARTIGOS.slice();
  const base = orig[0];
  const fake = (i) => Object.assign({}, base, { slug: "teste-" + i, titulo: "Teste " + i, publicadoEm: "2027-01-0" + i + "T07:00:00-03:00" });
  lib.DC_ARTIGOS.length = 0; lib.DC_ARTIGOS.push(base);
  let h = lib.blocoDoConvesHome();
  expect(h.includes('class="dc-n1"') && h.includes("Ler o relato") && (h.match(/<article/g) || []).length === 1, "1 editorial");
  lib.DC_ARTIGOS.push(fake(1));
  h = lib.blocoDoConvesHome();
  expect(h.includes('class="dc-n2"') && (h.match(/<article/g) || []).length === 2 && h.indexOf("Teste 1") < h.indexOf("O offshore não é um morango"), "2 editoriais, mais recente primeiro");
  lib.DC_ARTIGOS.length = 0; orig.forEach((a) => lib.DC_ARTIGOS.push(a)); lib.DC_ARTIGOS.push(fake(3));
  h = lib.blocoDoConvesHome();
  expect((h.match(/<article/g) || []).length === 3 && h.includes("Ver todos em Do Convés") && h.includes("Teste 3"), "4+: 3 mais recentes + CTA");
  lib.DC_ARTIGOS.length = 0; orig.forEach((a) => lib.DC_ARTIGOS.push(a));
});
// Textos integrais aprovados pelo Oliver (19/12/2026): qualquer alteração de uma vírgula quebra a soma.
const TEXTOS_APROVADOS = {
  "o-offshore-que-construimos-para-as-proximas-geracoes": { n: 18, sha: "0f1acd6f6667875a", destaque: "Nós, que somos mais antigos, arrumamos a cama para os mais novos deitarem.", data: "2026-12-19",
    fina: "Uma reflexão sobre a evolução da segurança offshore, o legado dos profissionais mais antigos e a responsabilidade das novas gerações." },
  "sem-o-meu-time-eu-nao-sou-ninguem": { n: 37, sha: "9161cb41edce1b5d", destaque: "Sem o meu time, eu não sou ninguém.", data: "2026-12-19",
    fina: "O que quase 18 anos de offshore me ensinaram sobre crescimento profissional, humildade e liderança." }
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
    expect(html.includes("Mais do Convés") && html.includes("O offshore não é um morango"), "navegação da seção");
  });
}
test("intertítulos do próprio texto viram <h2>, sem o marcador", () => {
  const html = lib.renderDoConvesArtigo("sem-o-meu-time-eu-nao-sou-ninguem");
  for (const t of ["O trabalho de formiguinha", "Antes de chegar, aprenda a observar", "Empatia com equilíbrio", "Não espere apenas pela oportunidade"]) expect(html.includes("<h2>" + t + "</h2>"), t);
  expect(!html.includes("## "));
});
test("/do-conves: 3 editoriais, posicionamento editorial e JSON-LD da coleção", () => {
  const html = lib.renderDoConvesIndex();
  expect((html.match(/class="dc-ler"/g) || []).length === 3);
  expect(lib.DC_POSICIONAMENTO.every((t) => html.includes(esc(t))) && html.includes(lib.DC_LEMA) && html.includes("Fleet Deck Supervisor"));
  expect(html.includes('"@type":"CollectionPage"') && (html.match(/"@type":"Article"/g) || []).length === 3);
});
test("rota /do-conves, sitemap, menu e link contextual existem", () => {
  expect(SRC.includes('url.pathname === "/do-conves"') && SRC.includes('url.pathname.startsWith("/do-conves/")'));
  expect(SRC.includes('xmlUrl(base + "/do-conves"') && SRC.includes("a('/do-conves', 'Do Convés')"));
  expect(SRC.includes('<a href="/do-conves/o-offshore-nao-e-um-morango">Do Convés: O offshore não é um morango →</a>'));
});
console.log("\n" + pass + " passaram, " + fail + " falharam");
process.exit(fail ? 1 : 0);
