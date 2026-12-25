/**
 * Quiz Offshore (05/12/2026): só perguntas das Dicas Offshore validadas, com fonte. Usage: node tests/quiz_offshore_test.js
 */
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const W = fs.readFileSync(path.join(__dirname, "..", "worker.js"), "utf8");
const QJS = fs.readFileSync(path.join(__dirname, "..", "public", "js", "quiz.js"));
const COL = fs.readFileSync(path.join(__dirname, "..", "..", "shrill-pond-a915-fix", "worker.js"), "utf8");
let ok = 0, falhas = 0;
const test = (n, f) => { try { f(); ok++; console.log("  ✓ " + n); } catch (e) { falhas++; console.log("  ✗ " + n + " — " + e.message); } };
const expect = (c, m) => { if (!c) throw new Error(m || "falhou"); };
const src = QJS.toString();
const P = new Function(src.slice(src.indexOf("var P = ["), src.indexOf("var RODADA")) + "\nreturn P;")();
const catalogo = COL.slice(COL.indexOf("const DICAS_CATALOGO = ["), COL.indexOf("];", COL.indexOf("const DICAS_CATALOGO = [")));
const validadas = [...catalogo.matchAll(/st: 'V'[\s\S]*?t: '((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]).join(" \n ");

test("versão do asset confere com o arquivo (cache imutável não serve quiz velho)", () => {
  const h = crypto.createHash("sha256").update(QJS).digest("hex").slice(0, 10);
  expect(W.includes("const QUIZ_JS_VERSAO = '" + h + "';"), "QUIZ_JS_VERSAO desatualizada (" + h + ")");
});
test("perguntas bem formadas: 1 certa + 3 erradas distintas, explicação e fonte", () => {
  expect(P.length >= 15, "poucas perguntas: " + P.length);
  for (const p of P) expect(p.q && p.c && p.e.length === 3 && !p.e.includes(p.c) && new Set(p.e).size === 3 && p.x.length > 40 && p.f, p.q);
});
test("nada inventado: números e itens de norma das explicações existem no catálogo validado das Dicas", () => {
  for (const p of P) for (const n of (p.x.match(/\d+(?:[.,]\d+)?/g) || [])) expect(validadas.includes(n), `"${n}" de "${p.q}" não está nas dicas validadas`);
});
test("página, rota, sitemap e rodapé", () => {
  expect(W.includes('if (url.pathname === "/quiz-offshore") return new Response(renderQuizOffshore()') && W.includes('<div id="quizApp">'), "rota/página");
  // Quality First 1.0 (21/12/2026): o quiz continua no ar e no rodapé, mas saiu do sitemap (sem texto próprio indexável).
  expect(!/ROTAS_ESTATICAS_SITEMAP = \[[^\]]*"\/quiz-offshore"/.test(W), "quiz voltou ao sitemap");
  expect(W.includes('<a href="/quiz-offshore">Quiz Offshore</a>'), "rodapé");
});
console.log(`\n${ok} passaram, ${falhas} falharam`); process.exit(falhas ? 1 : 0);
