/**
 * Fotos das notícias pelo próprio domínio (05/12/2026): a bordo, a rede deixava passar ownews.com.br e não as
 * fotos dos sites das fontes. Usage: node tests/imagens_proxy_test.js
 */
const fs = require("fs"), path = require("path");
const W = fs.readFileSync(path.join(__dirname, "..", "worker.js"), "utf8");
let ok = 0, falhas = 0;
const test = (n, f) => { try { f(); ok++; console.log("  ✓ " + n); } catch (e) { falhas++; console.log("  ✗ " + n + " — " + e.message); } };
const expect = (c, m) => { if (!c) throw new Error(m || "falhou"); };
const ini = W.indexOf("const HOSTS_IMG_PROXY = /");
const { viaOWNews, HOSTS_IMG_PROXY } = new Function(W.slice(ini, W.indexOf("\n", W.indexOf("function viaOWNews", ini))) + "\nreturn { viaOWNews, HOSTS_IMG_PROXY };")();

test("foto de fonte conhecida vira /img?u= (URL codificada, sem aspas nem parênteses no url())", () => {
  const u = "https://uploads.eixos.com.br/2026/12/ypfb.jpeg";
  expect(viaOWNews(u) === "/img?u=" + encodeURIComponent(u), viaOWNews(u));
  const q = viaOWNews("https://www.offshore-energy.biz/a%27b.jpg?w=1600&q=80");
  expect(!/['"() ]/.test(q) && decodeURIComponent(q.slice(7)) === "https://www.offshore-energy.biz/a%27b.jpg?w=1600&q=80", q);
});
test("host fora da lista, http, data: e lixo seguem com a URL original (não é proxy aberto)", () => {
  for (const u of ["https://exemplo.com/x.jpg", "http://uploads.eixos.com.br/x.jpg", "data:image/svg+xml,abc", "/icons/a.png", "nada"]) expect(viaOWNews(u) === u, u);
  expect(!HOSTS_IMG_PROXY.test("eixos.com.br.atacante.com") && !HOSTS_IMG_PROXY.test("falsogov.br"), "sufixo falso aceito");
  expect(HOSTS_IMG_PROXY.test("www.presalpetroleo.gov.br") && HOSTS_IMG_PROXY.test("agencia.petrobras.com.br"));
});
test("rota /img: só https + host da lista, nunca devolve HTML/JSON, cache de 7 dias, noindex; antes do carregamento de vagas", () => {
  const r = W.slice(W.indexOf('if (url.pathname === "/img") {'), W.indexOf('// Vagas: páginas leem a lista viva'));
  expect(r.includes('alvo.protocol !== "https:" || !HOSTS_IMG_PROXY.test(alvo.hostname)') && r.includes("cacheTtl: 604800") && r.includes('"X-Robots-Tag": "noindex"') && /html\|json\|javascript/.test(r), "rota incompleta");
});
test("servidor e cliente usam o proxy; og:image e JSON-LD continuam com URL absoluta", () => {
  expect(W.includes("return { src: viaOWNews(String(artigo.image_url)") && W.includes("return { src: viaOWNews(String(noticia.image_url)"), "sem proxy");
  expect(W.includes("const HOSTS_IMG_PROXY = ${HOSTS_IMG_PROXY};"), "cliente sem a mesma lista");
  expect(W.includes("image: [imagemArtigo.src.startsWith('/') ? 'https://ownews.com.br' + imagemArtigo.src : imagemArtigo.src]"), "JSON-LD relativo");
  expect(W.includes("imagemUrl: imagemArtigo.ilustrativa ? OG_IMAGEM_PADRAO : String(artigo.image_url)"), "og:image relativo");
});
console.log(`\n${ok} passaram, ${falhas} falharam`); process.exit(falhas ? 1 : 0);
