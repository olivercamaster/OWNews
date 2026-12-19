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
const lib = new Function("escaparHTML", "paginaChrome", "breadcrumb",
  MODULO + "\nreturn { DC_ARTIGOS, DC_NOTA, DC_BIO, blocoDoConvesHome, renderDoConvesArtigo, renderDoConvesIndex, dcLeitura };")(
  esc, (t, d, c, u, o) => JSON.stringify({ t, d, u, o }) + c, () => "");

test("módulo Do Convés encontrado", () => expect(ini > 0 && fim > ini && lib.DC_ARTIGOS.length >= 1));
test("CSS do Do Convés é Static Asset com versão = sha256 do arquivo", () => {
  const css = fs.readFileSync(path.join(RAIZ, "public", "css", "do-conves.css"), "utf8");
  const v = crypto.createHash("sha256").update(css).digest("hex").slice(0, 10);
  const m = SRC.match(/const DC_CSS_VERSAO = '([0-9a-f]{10})'/);
  expect(m && m[1] === v, "constante " + (m && m[1]) + " ≠ arquivo " + v);
  expect(!css.includes("<style>"));
});
test("worker.js dentro do guard de tamanho (1.760.000 B)", () => expect(Buffer.byteLength(SRC) <= 1760000, String(Buffer.byteLength(SRC))));
test("Home enxuta: Do Convés logo depois de Minha Escala, ANTES do Radar e de 'Aconteceu no Offshore'", () => {
  expect(/html = html\.replace\('<a class="central-home-cta" href="\/radar-offshore" id="radarHomeCta"', blocoDoConvesHome\(\) \+/.test(SRC));
  const m = SRC.indexOf('<section class="me-bar" id="minhaEscalaHome">');
  const r = SRC.indexOf('<a class="central-home-cta" href="/radar-offshore" id="radarHomeCta"');
  const h = SRC.indexOf('<div class="aconteceu-head" id="aconteceuHead">');
  expect(m > 0 && r > m && h > r);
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
test("1 editorial: composição ampla; sem 'Ver todos' e sem placeholder", () => {
  const h = lib.blocoDoConvesHome();
  expect(h.includes('class="dc-n1"') && h.includes("Ler o relato") && !h.includes("Ver todos") && !/lorem/i.test(h));
  expect((h.match(/<article/g) || []).length === 1);
});
test("2, 3 e 4+ editoriais: layout cresce sozinho; mostra os 3 mais recentes + CTA", () => {
  const base = lib.DC_ARTIGOS[0];
  const fake = (i) => Object.assign({}, base, { slug: "teste-" + i, titulo: "Teste " + i, publicadoEm: "2027-01-0" + i + "T07:00:00-03:00" });
  lib.DC_ARTIGOS.push(fake(1));
  let h = lib.blocoDoConvesHome();
  expect(h.includes('class="dc-n2"') && (h.match(/<article/g) || []).length === 2 && h.indexOf("Teste 1") < h.indexOf("O offshore não é um morango"), "2 editoriais, mais recente primeiro");
  lib.DC_ARTIGOS.push(fake(2));
  h = lib.blocoDoConvesHome();
  expect(h.includes('class="dc-n3"') && (h.match(/<article/g) || []).length === 3 && !h.includes("Ver todos"));
  lib.DC_ARTIGOS.push(fake(3));
  h = lib.blocoDoConvesHome();
  expect((h.match(/<article/g) || []).length === 3 && h.includes("Ver todos em Do Convés") && !h.includes("Teste 3</a>") === false, "4+: 3 mais recentes + CTA");
  while (lib.DC_ARTIGOS.length > 1) lib.DC_ARTIGOS.pop();
});
test("rota /do-conves, sitemap, menu e link contextual existem", () => {
  expect(SRC.includes('url.pathname === "/do-conves"') && SRC.includes('url.pathname.startsWith("/do-conves/")'));
  expect(SRC.includes('xmlUrl(base + "/do-conves"') && SRC.includes("a('/do-conves', 'Do Convés')"));
  expect(SRC.includes('<a href="/do-conves/o-offshore-nao-e-um-morango">Do Convés: O offshore não é um morango →</a>'));
});
console.log("\n" + pass + " passaram, " + fail + " falharam");
process.exit(fail ? 1 : 0);
