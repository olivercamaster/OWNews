#!/usr/bin/env node
/**
 * Validação de navegador — Do Convés Stories 2.0 (21/12/2026).
 * Rodar: node tests/playwright_stories.js [pasta-para-salvar-as-artes]
 * Requer o Chromium do Playwright. Fica fora do run_all (não é *_test): o build da Cloudflare não tem navegador.
 *
 * Renderiza cada episódio com o próprio worker (fetch local, sem rede para o portal), abre a galeria em
 * desktop, Android e iPhone (emulados) e confere: ≥5 artes PNG 1080×1920 distintas, trecho inteiro dentro da
 * zona útil (sem cortar, sem invadir as faixas que o Instagram cobre), navegação lateral (setas e teclado),
 * compartilhamento individual (Web Share de arquivo + link copiado), download individual (PNG) e em lote (ZIP).
 */
const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const { pathToFileURL } = require("url");
const { chromium, devices } = require("playwright");

const RAIZ = path.join(__dirname, "..");
const SAIDA = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), "dc-stories-"));
const MIME = { ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp", ".ico": "image/x-icon", ".woff2": "font/woff2" };
let pass = 0, fail = 0;
function ok(nome, cond, info) {
  if (cond) { pass++; console.log("  ✓ " + nome); } else { fail++; console.log("  ✗ " + nome + (info ? " — " + info : "")); }
}
function png(buf) { // largura/altura do IHDR
  return { sig: buf.slice(1, 4).toString() === "PNG", w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

(async () => {
  const worker = (await import(pathToFileURL(path.join(RAIZ, "worker.js")).href)).default;
  const { DC_ARTIGOS } = await (async () => {
    const S = require(path.join(RAIZ, "do-conves", "stories.js"));
    const html = await (await worker.fetch(new Request("https://ownews.com.br/do-conves"), {}, { waitUntil() {}, passThroughOnException() {} })).text();
    const slugs = [...new Set([...html.matchAll(/href="\/do-conves\/([a-z0-9-]+)"/g)].map((m) => m[1]))];
    return { DC_ARTIGOS: slugs, S };
  })();
  ok("índice do Do Convés lista os episódios", DC_ARTIGOS.length >= 5, DC_ARTIGOS.join(","));

  const browser = await chromium.launch();
  const perfis = [
    ["desktop", { viewport: { width: 1280, height: 900 }, acceptDownloads: true }],
    ["android", { ...devices["Pixel 7"], acceptDownloads: true }],
    ["ios", { ...devices["iPhone 13"], acceptDownloads: true }]
  ];
  for (const slug of DC_ARTIGOS) {
    const resp = await worker.fetch(new Request("https://ownews.com.br/do-conves/" + slug), {}, { waitUntil() {}, passThroughOnException() {} });
    const pagina = await resp.text();
    ok(slug + ": worker responde 200 com a galeria", resp.status === 200 && pagina.includes('id="dcStory"') && pagina.includes("data-trechos="));
    for (const [perfil, opcoes] of perfis) {
      const ctx = await browser.newContext(opcoes);
      await ctx.addInitScript((perfil) => {
        window.__share = []; window.__clip = [];
        // o portal não conta navegador automatizado como leitor (navigator.webdriver); aqui é preciso ver as métricas
        try { Object.defineProperty(Object.getPrototypeOf(navigator), "webdriver", { get: () => false, configurable: true }); } catch (e) {}
        try { Object.defineProperty(navigator, "clipboard", { value: { writeText: (t) => { window.__clip.push(t); return Promise.resolve(); } }, configurable: true }); } catch (e) {}
        if (perfil !== "desktop") { // o Chromium headless não tem folha de compartilhamento: simula a API do sistema
          navigator.canShare = (d) => !!(d && d.files && d.files.length && d.files.every((f) => f instanceof File && f.type === "image/png"));
          navigator.share = (d) => { window.__share.push(d.files.map((f) => ({ nome: f.name, tipo: f.type, tam: f.size }))); return Promise.resolve(); };
        }
      }, perfil);
      const evs = [];
      await ctx.route("**/*", async (route) => {
        const u = new URL(route.request().url());
        if (u.hostname === "ownews.com.br") {
          if (u.pathname === "/api/evento") { try { evs.push(JSON.parse(route.request().postData()).name); } catch (e) {} return route.fulfill({ status: 204, body: "" }); }
          if (u.pathname === "/do-conves/" + slug) return route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: pagina });
          const arq = path.join(RAIZ, "public", decodeURIComponent(u.pathname));
          if (arq.startsWith(path.join(RAIZ, "public")) && fs.existsSync(arq) && fs.statSync(arq).isFile())
            return route.fulfill({ status: 200, contentType: MIME[path.extname(arq)] || "application/octet-stream", body: fs.readFileSync(arq) });
          return route.fulfill({ status: 204, body: "" });
        }
        if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return route.continue();
        return route.abort();
      });
      const page = await ctx.newPage();
      const erros = [];
      page.on("pageerror", (e) => erros.push(e.message));
      await page.goto("https://ownews.com.br/do-conves/" + slug, { waitUntil: "domcontentloaded" });
      const t0 = Date.now();
      await page.waitForSelector("#dcStory:not([hidden]) .dc-story-btn");
      await page.click(".dc-story-btn");
      await page.waitForFunction(() => { const z = document.querySelector('[data-acao="zip"]'); return z && !z.disabled; }, null, { timeout: 30000 });
      const ms = Date.now() - t0;
      const info = await page.evaluate(async () => {
        const figs = [...document.querySelectorAll(".dc-story-fig")];
        const imgs = await Promise.all(figs.map(async (f) => {
          const b = new Uint8Array(await (await fetch(f.querySelector("img").src)).arrayBuffer());
          let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
          return btoa(s);
        }));
        return { n: figs.length, legendas: figs.map((f) => f.querySelector("figcaption").textContent), layout: window.__dcStoryLayout, imgs,
          trechos: JSON.parse(document.getElementById("dcStory").getAttribute("data-trechos")) };
      });
      const bufs = info.imgs.map((b) => Buffer.from(b, "base64"));
      const pre = slug + " [" + perfil + "]";
      ok(pre + ": " + info.n + " artes geradas em " + ms + " ms", info.n >= 5 && bufs.length === info.n);
      ok(pre + ": todas PNG 1080×1920", bufs.every((b) => { const p = png(b); return p.sig && p.w === 1080 && p.h === 1920; }));
      ok(pre + ": artes distintas", new Set(bufs.map((b) => crypto.createHash("sha1").update(b).digest("hex"))).size === bufs.length);
      ok(pre + ": peso de imagem saudável (40 KB–3 MB)", bufs.every((b) => b.length > 40000 && b.length < 3e6), bufs.map((b) => b.length).join(","));
      const L = info.layout;
      ok(pre + ": trecho inteiro, sem cortar, dentro da zona útil", L.length === info.n && L.every((l) => l.cabe && l.topo >= l.limiteTopo - 1 && l.base <= l.limiteBase + 1 && l.maior <= l.largura),
        JSON.stringify(L.filter((l) => !(l.cabe && l.topo >= l.limiteTopo - 1 && l.base <= l.limiteBase + 1 && l.maior <= l.largura))));
      ok(pre + ": corpo legível (≥ 36 px na arte)", L.every((l) => l.tam >= 36), L.map((l) => l.tam).join(","));
      if (perfil === "desktop") {
        for (let i = 0; i < bufs.length; i++) fs.writeFileSync(path.join(SAIDA, slug + "-" + (i + 1) + "-" + info.trechos[i][0] + ".png"), bufs[i]);
        console.log("      tamanhos: " + L.map((l) => l.tipo + " " + l.tam + "px/" + l.linhas + "l").join(" · "));
      }
      // navegação lateral: botão e teclado
      if (perfil === "desktop") {
        await page.click('[data-acao="prox"]');
        await page.waitForFunction(() => /Arte 2 de/.test(document.querySelector(".dc-story-legenda").textContent));
        await page.focus(".dc-story-trilho"); await page.keyboard.press("ArrowRight");
        await page.waitForFunction(() => /Arte 3 de/.test(document.querySelector(".dc-story-legenda").textContent));
        await page.keyboard.press("ArrowLeft");
        await page.waitForFunction(() => /Arte 2 de/.test(document.querySelector(".dc-story-legenda").textContent));
        ok(pre + ": navegação lateral (seta e teclado)", true);
      } else {
        // deslize: rola o trilho até a 3ª arte e espera a seleção acompanhar
        await page.evaluate(() => { const t = document.querySelector(".dc-story-trilho"), f = document.querySelectorAll(".dc-story-fig")[2]; t.scrollLeft = f.offsetLeft - (t.clientWidth - f.clientWidth) / 2; });
        await page.waitForFunction(() => /Arte 3 de/.test(document.querySelector(".dc-story-legenda").textContent), null, { timeout: 5000 }).catch(() => {});
        ok(pre + ": deslizar o trilho muda a arte escolhida", /Arte 3 de/.test(await page.textContent(".dc-story-legenda")));
      }
      const idx = perfil === "desktop" ? 2 : 3;
      // download individual
      const [dl] = await Promise.all([page.waitForEvent("download"), page.click('[data-acao="baixar"]')]);
      const arqPng = path.join(SAIDA, "dl-" + perfil + "-" + dl.suggestedFilename()); await dl.saveAs(arqPng);
      const p1 = png(fs.readFileSync(arqPng));
      ok(pre + ": Baixar PNG entrega a arte escolhida (" + dl.suggestedFilename() + ")", p1.w === 1080 && p1.h === 1920 && dl.suggestedFilename() === "do-conves-" + slug + "-stories-" + idx + "-" + info.trechos[idx - 1][0] + ".png");
      // ZIP
      const [dz] = await Promise.all([page.waitForEvent("download"), page.click('[data-acao="zip"]')]);
      const arqZip = path.join(SAIDA, "dl-" + perfil + "-" + dz.suggestedFilename()); await dz.saveAs(arqZip);
      const zinfo = JSON.parse(execFileSync("python3", ["-I", "-c", "import zipfile,sys,json,struct\nz=zipfile.ZipFile(sys.argv[1]);bad=z.testzip();ns=z.namelist();print(json.dumps({'bad':bad,'ns':ns,'dims':[list(struct.unpack('>II',z.read(n)[16:24])) for n in ns]}))", arqZip]).toString());
      ok(pre + ": ZIP íntegro com " + zinfo.ns.length + " PNG 1080×1920", zinfo.bad === null && zinfo.ns.length === info.n && zinfo.dims.every((d) => d[0] === 1080 && d[1] === 1920));
      // compartilhar + copiar link
      const share = await page.evaluate(() => { const b = document.querySelector('[data-acao="share"]'); return { visivel: !b.hidden, ativo: !b.disabled }; });
      if (perfil === "desktop") {
        ok(pre + ": no desktop, compartilhar fica oculto (baixar + copiar link)", !share.visivel);
      } else {
        await page.click('[data-acao="share"]');
        const r = await page.evaluate(() => ({ s: window.__share, c: window.__clip }));
        ok(pre + ": Compartilhar esta arte → Web Share com 1 PNG + link copiado", share.visivel && r.s.length === 1 && r.s[0].length === 1 && r.s[0][0].tipo === "image/png" && r.s[0][0].nome.includes("-stories-" + idx + "-") && r.c[0] === "https://ownews.com.br/do-conves/" + slug, JSON.stringify(r));
      }
      await page.click('[data-acao="copiar"]');
      const clip = await page.evaluate(() => window.__clip);
      ok(pre + ": Copiar link do episódio", clip[clip.length - 1] === "https://ownews.com.br/do-conves/" + slug);
      await page.waitForTimeout(300);
      ok(pre + ": métricas próprias (/api/evento) disparadas", evs.includes("do_conves_story_open_" + perfil) && evs.some((e) => /^do_conves_story_download_a[1-5]$/.test(e)) && evs.includes("do_conves_story_zip"), evs.join(","));
      ok(pre + ": sem erro de JavaScript", erros.length === 0, erros.join(" | "));
      if (slug === DC_ARTIGOS[0]) await page.locator("#dcStory").screenshot({ path: path.join(SAIDA, "galeria-" + perfil + ".png") });
      await ctx.close();
    }
  }
  // Sem JS do Stories carregado/aberto, o editorial não paga nada: a galeria só gera ao abrir.
  await browser.close();
  console.log("\nArtes salvas em " + SAIDA);
  console.log(pass + " passaram, " + fail + " falharam");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
