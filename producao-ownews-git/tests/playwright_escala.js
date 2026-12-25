/**
 * Playwright — Minha Escala (atualizado em 24/12/2026 para a tela atual).
 *
 * Local (sobe o servidor de teste do worker):  node tests/playwright_escala.js
 * Produção:                                   PROD=https://ownews.com.br node tests/playwright_escala.js
 *
 * Em produção o teste marca o navegador como interno (ownews_interno=1) e
 * bloqueia /api/* e analytics, para não entrar nas métricas.
 * Chrome: o do Playwright instalado; CHROME=/caminho troca o executável.
 */
const { spawn } = require("child_process");
const path = require("path");
const { chromium } = require("playwright");

const VIEWPORTS = [["celular", { width: 390, height: 844 }], ["computador", { width: 1280, height: 900 }]];
let passed = 0, failed = 0;
function report(name, ok, reason) {
  if (ok) { console.log("  ✓ " + name); passed++; }
  else { console.log("  ✗ FAIL " + name + (reason ? ": " + reason : "")); failed++; }
}

async function base() {
  if (process.env.PROD) return { url: process.env.PROD.replace(/\/$/, ""), stop() {} };
  const srv = spawn(process.execPath, [path.join(__dirname, "playwright_comunidade.js")],
    { env: Object.assign({}, process.env, { SO_SERVIDOR: "1" }), stdio: ["ignore", "pipe", "ignore"] });
  const url = await new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error("servidor local não subiu")), 60000);
    srv.stdout.on("data", (d) => { const m = String(d).match(/http:\/\/localhost:\d+/); if (m) { clearTimeout(t); res(m[0]); } });
  });
  return { url, stop() { srv.kill(); } };
}

async function rodar(browser, BASE, nome, viewport) {
  console.log("\n[" + nome.toUpperCase() + "]");
  const ctx = await browser.newContext({ viewport });
  await ctx.addInitScript(() => { try { localStorage.setItem("ownews_interno", "1"); } catch (e) {} });
  if (process.env.PROD) await ctx.route(/\/api\/|googlesyndication|google-analytics|googletagmanager|cloudflareinsights/, (r) => r.abort());
  const page = await ctx.newPage();
  const erros = [];
  page.on("pageerror", (e) => erros.push(e.message));

  const r = await page.goto(BASE + "/minha-escala", { waitUntil: "load", timeout: 45000 });
  report("página carregou com 200", r && r.status() === 200, r && String(r.status()));
  report("formEscala presente", !!(await page.$("#formEscala")));
  const tabCal = await page.$('[data-tab="calendario"]');
  report('abas "calendario" e "anual" presentes', !!tabCal && !!(await page.$('[data-tab="anual"]')));
  report("aba calendário ativa por padrão", ((tabCal && (await tabCal.getAttribute("class"))) || "").includes("ativo"));

  // Configura 14x14
  await page.selectOption("#escalaTipo", "14x14");
  await page.fill("#escalaData", "2026-12-20");
  await page.selectOption("#escalaTipoRef", "embarquei");
  await page.click('#formEscala button[type="submit"]');
  await page.waitForSelector("#resultadoEscala:not([hidden])", { timeout: 10000 }).catch(() => {});
  report("resultado aparece após montar a escala", await page.isVisible("#resultadoEscala"));
  const salvo = await page.evaluate(() => { try { return JSON.stringify(localStorage).includes("14x14"); } catch (e) { return false; } });
  report("escala salva no navegador", salvo);

  const dias = await page.$$("#calGrid [data-utc]");
  report("calendário do mês com dias", dias.length >= 28, "dias=" + dias.length);
  const emb = await page.$$eval("#calGrid [data-utc]", (l) => l.filter((d) => /embarcado/.test(d.className)).length);
  report("dias embarcados marcados no calendário", emb > 0, "embarcados=" + emb);

  // Painel do dia
  if (dias.length) {
    await dias[Math.min(10, dias.length - 1)].click();
    await page.waitForTimeout(400);
    report("painel do dia abre ao tocar num dia", await page.isVisible("#escalaDiaDetalhe"));
    const txt = (await page.textContent("#escalaDiaDetalhe")) || "";
    report("painel do dia tem ações (dobra, férias, evento)", /DOBRA/i.test(txt) && /F[ÉE]RIAS/i.test(txt) && /EVENTO/i.test(txt), txt.slice(0, 80));
    const fechar = await page.$("#btnFecharDiaDetalhe");
    if (fechar && await fechar.isVisible()) await fechar.click();
  }

  // Escala anual
  await page.click('[data-tab="anual"]');
  await page.waitForTimeout(500);
  const meses = await page.$$eval("#escalaAnualGrid [data-utc]", (l) => l.length);
  report("escala anual renderizada", meses >= 300, "dias=" + meses);

  // Feriados e consistência
  const html = await page.content();
  report("feriados nacionais no código da página", ["datasImportantesDoAno", "Tiradentes", "Finados", "Consci", "Proclama"].every((k) => html.includes(k)));
  const lat = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  report("sem rolagem lateral", lat <= 1, "excesso=" + lat);
  if (nome === "celular") await page.screenshot({ path: path.join(process.env.OUT || require("os").tmpdir(), "escala-" + nome + ".png") });

  await page.goto(BASE + "/central-do-trabalhador", { waitUntil: "load", timeout: 45000 });
  const central = (await page.textContent("body")) || "";
  report("Central do Trabalhador mostra o status da escala", /EMBARCADO|FOLGA|embarque/i.test(central));

  const fatais = erros.filter((e) => /SyntaxError|ReferenceError|TypeError/.test(e));
  report("sem erros de JS críticos", fatais.length === 0, fatais[0]);
  await ctx.close();
}

(async () => {
  const srv = await base();
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  try {
    for (const [n, v] of VIEWPORTS) await rodar(browser, srv.url, n, v);
  } catch (err) { console.error("\nERROR:", err.message); failed++; }
  finally { await browser.close(); srv.stop(); }
  console.log("\n" + "═".repeat(60));
  console.log(`PLAYWRIGHT ESCALA (${process.env.PROD ? "produção" : "local"}): ${passed}/${passed + failed} passed, ${failed} failed`);
  console.log("═".repeat(60));
  process.exit(failed > 0 ? 1 : 0);
})();
