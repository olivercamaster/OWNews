#!/usr/bin/env node
/* Gera a imagem de apresentação (Open Graph 1200×630, JPG) de cada capítulo do Do Convés.
 * Tipográfica: título aprovado, número permanente, categoria e autor, lidos da PRÓPRIA página renderizada
 * pelo worker (nada é reescrito, nada vem de IA). Mesma identidade das artes de Stories.
 * Uso (precisa do Chromium e das fontes do Google): node tests/gerar_og_do_conves.js [slug ...]
 * Fora do run_all; o do_conves_test confere que todo capítulo numerado tem o arquivo. */
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');

const RAIZ = path.join(__dirname, '..');
const SAIDA = path.join(RAIZ, 'public/img/do-conves/og');
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const des = (t) => t.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

(async () => {
  globalThis.caches = globalThis.caches || { default: { match: async () => undefined, put: async () => {} } };
  const W = (await import(pathToFileURL(path.join(RAIZ, 'worker.js')).href)).default;
  const { DC_CAPITULOS } = await import(pathToFileURL(path.join(RAIZ, 'do-conves/colecao.js')).href);
  const slugs = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(DC_CAPITULOS);
  fs.mkdirSync(SAIDA, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  for (const slug of slugs) {
    const r = await W.fetch(new Request('https://ownews.com.br/do-conves/' + slug), {}, { waitUntil() {} });
    const html = await r.text();
    const titulo = des((html.match(/<h1>([^<]+)<\/h1>/) || [])[1] || '');
    const num = (html.match(/class="dc-cap-num">Capítulo (\d+)</) || [])[1];
    const cat = des((html.match(/class="dc-cap-cat">([^<]+)</) || [])[1] || '');
    if (r.status !== 200 || !titulo || !num) throw new Error('capítulo sem título/número: ' + slug);
    const tam = titulo.length > 60 ? 58 : titulo.length > 38 ? 66 : 76;
    await p.setContent(`<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,700&family=Archivo:wght@600;700;800&display=block" rel="stylesheet">
<style>*{margin:0;box-sizing:border-box}html,body{width:1200px;height:630px}
body{background:#0a1824;color:#f4f7fa;font-family:Archivo,sans-serif;position:relative;overflow:hidden}
.borda{position:absolute;inset:28px;border:1px solid rgba(216,180,106,.28);border-radius:22px}
.num{position:absolute;right:52px;bottom:-70px;font:700 430px/1 'Source Serif 4',serif;color:rgba(244,247,250,.045);letter-spacing:-.02em}
.c{position:absolute;left:84px;right:84px;top:82px;bottom:76px;display:flex;flex-direction:column}
.id{font-weight:800;font-size:21px;letter-spacing:.2em;text-transform:uppercase;color:#d8b46a}
.id i{font-style:normal;color:#9fb4c4;font-weight:700}
.risco{width:64px;height:3px;background:#d8b46a;margin:26px 0 30px}
h1{font:700 ${tam}px/1.08 'Source Serif 4',serif;letter-spacing:-.012em;max-width:900px}
.pe{margin-top:auto;display:flex;align-items:flex-end;justify-content:space-between}
.autor b{display:block;font-weight:700;font-size:27px}.autor span{font-weight:600;font-size:20px;color:#9fb4c4}
.logo{font-weight:800;font-size:40px;letter-spacing:-.02em}.logo span{color:#1e90ff}</style></head><body>
<div class="borda"></div><div class="num">${esc(num)}</div>
<div class="c"><p class="id">Do Convés · Capítulo ${esc(num)}${cat ? ' <i>· ' + esc(cat) + '</i>' : ''}</p><div class="risco"></div>
<h1>${esc(titulo)}</h1>
<div class="pe"><p class="autor"><b>Oliver Camacam</b><span>Profissional offshore desde 2009</span></p><p class="logo">OW<span>News</span></p></div></div>
</body></html>`, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    const altura = await p.$eval('h1', (h) => h.getBoundingClientRect().bottom);
    if (altura > 470) throw new Error('título não coube: ' + slug);
    await p.screenshot({ path: path.join(SAIDA, slug + '.jpg'), type: 'jpeg', quality: 86 });
    console.log('ok ' + num + ' ' + slug + ' (' + Math.round(fs.statSync(path.join(SAIDA, slug + '.jpg')).size / 1024) + ' KB)');
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
