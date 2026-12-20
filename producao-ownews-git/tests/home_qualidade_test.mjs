#!/usr/bin/env node
/* Auditoria final da Home (26/10/2026) — trava as correções de qualidade:
 * foto com apóstrofo, miniaturas de Últimas sob demanda, rótulo da manchete
 * legível, preço do Mercado Offshore inteiro, cotação implausível fora e aba
 * Home funcional. Sem rede. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FRONT = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'worker.js'), 'utf8');
let pass = 0, fail = 0;
const test = (nome, fn) => { try { fn(); pass++; console.log('  ✓ ' + nome); } catch (e) { fail++; console.log('  ✗ ' + nome + '\n      ' + e.message); } };
const expect = (c, m) => { if (!c) throw new Error(m || 'falhou'); };
const RE_CSS_URL = /\.replace\(\/\['"\(\) \]\/g, \(?c\)? => '%' \+ c\.charCodeAt\(0\)\.toString\(16\)\.toUpperCase\(\)\)/g;

console.log('\nHome — qualidade (auditoria final)');
test("foto com ' \" ( ) ou espaço não quebra o background (cliente e servidor)", () => {
  expect((FRONT.match(RE_CSS_URL) || []).length === 2, 'codificação ausente em imagemDe/imagemComFallbackServidor');
  const cod = (u) => u.replace(/['"() ]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
  const css = "background-image:url('" + cod("https://x.biz/media/Reach Subsea and Eidesvik's (1).jpg") + "')";
  expect(css === "background-image:url('https://x.biz/media/Reach%20Subsea%20and%20Eidesvik%27s%20%281%29.jpg')", css);
});
test('Home enxuta (19/12/2026): sem Giro/Últimas/M&E/Operações na Home; capas de Mais Lidas sob demanda', () => {
  const MAIN0 = FRONT.slice(FRONT.indexOf('<main class="container" id="conteudo">'), FRONT.indexOf('</main>', FRONT.indexOf('<main class="container" id="conteudo">')));
  for (const id of ['id="giro24h"', 'id="ultimas"', 'id="mercado"', 'id="operacoes"', 'id="ultimasBody"']) expect(!MAIN0.includes(id), id + ' voltou para a Home');
  for (const fn of ['function renderUltimas(', 'function renderMercado(', 'function renderOperacoes(', 'function renderTicker(']) expect(!FRONT.includes(fn), fn + ' morto voltou');
  expect(FRONT.includes("homeSsrCapa(h, 'cover')") && FRONT.includes("homeSsrCapa(n, 'thumb')"), 'manchete/secundárias não são adiadas');
  expect(FRONT.includes("rootMargin: '600px 0px'") && FRONT.includes("if (!('IntersectionObserver' in window)) { raiz.querySelectorAll('[data-bg]').forEach(aplicar); return; }"), 'sem IO aplica na hora');
});
test('rótulo da manchete legível sobre foto clara', () => {
  expect(/\.lead \.eyebrow\{text-shadow:[^}]+\}/.test(FRONT));
});
test('Mercado Offshore: "R$" não se separa do valor', () => {
  expect(FRONT.includes('.mo-preco,.mo-preco-row>span{white-space:nowrap}') && FRONT.includes('.mo-preco-row{display:flex;flex-wrap:wrap;'));
});
test('Mercado Agora: câmbio/commodity com variação ≥ 15% não aparece', () => {
  const fn = FRONT.slice(FRONT.indexOf('function renderMercadoAgora(macro){'), FRONT.indexOf('const BOLSA_PAIS'));
  expect(fn.includes("if (typeof m.variacao_percent === 'number' && Math.abs(m.variacao_percent) >= 15) return '';"));
});
test('aba Home da barra inferior leva ao topo (âncora existe)', () => {
  expect(FRONT.includes('<a href="#top" class="active">') && !FRONT.includes('href="#inicio"'));
});

console.log('\nHome — hierarquia de produto (Home enxuta, 19/12/2026)');
const MAIN = FRONT.slice(FRONT.indexOf('<main class="container" id="conteudo">'), FRONT.indexOf('</main>', FRONT.indexOf('<main class="container" id="conteudo">')));
test('ordem (Do Convés 2.0, 20/12): Minha Escala → Aeroportos → Ações → [Do Convés] → Vagas → Radar → Aconteceu (3) → Ver todas → Carreira Offshore; nada depois', () => {
  const pos = ['id="minhaEscalaHome"', 'id="aeroportos"', 'id="accessRow"', 'id="vagas-agora"', 'id="radarHomeCta"', 'id="aconteceuHead"', 'id="destaque"', 'href="/noticias">Ver todas as notícias', 'id="carreiras"'].map((m) => [m, MAIN.indexOf(m)]);
  for (const [m, i] of pos) expect(i > 0, m + ' ausente');
  for (let i = 1; i < pos.length; i++) expect(pos[i][1] > pos[i - 1][1], pos[i][0] + ' fora de ordem');
  // Saíram SÓ da Home (páginas e rotas continuam).
  for (const fora of ['id="mercadoAgora"', 'id="mercadoOffshore"', 'id="loja"', 'id="maisLidas"', 'id="homeAgenda"', 'id="ecossistema"', 'id="explica"']) expect(!MAIN.includes(fora), fora + ' ainda na Home');
  expect(MAIN.includes('<h2>Carreira Offshore</h2>') && MAIN.includes('${CARREIRA_OFFSHORE_HOME}') && !MAIN.includes('Central Offshore</h2>'), 'Carreira Offshore');
  // Injetado no SSR: Do Convés entre as Ações e Vagas. Placares e Agenda fora da Home; Explica não é injetado.
  expect(FRONT.includes("html.replace('<section class=\"ed-section vagas-home-section\" id=\"vagas-agora\" hidden></section>', blocoDoConvesHome() + '<section"), 'Do Convés logo acima de Vagas');
  const ssr = FRONT.slice(FRONT.indexOf('async function renderHomeServidor('), FRONT.indexOf('/* ==== HOME SSR: FIM'));
  expect(!ssr.includes('futebolModuloHome(') && !ssr.includes('blocoAgendaHome('), 'placares/agenda fora da Home');
  expect(!FRONT.includes("blocoExplicaHome() + '<a class"), 'Explica fora da Home');
});
test('menu principal: EMBARQUE, VAGAS, DO CONVÉS, RADAR, NOTÍCIAS, CARREIRA (destinos existentes); loja fora do topo', () => {
  const nav = FRONT.slice(FRONT.indexOf('const NAV_PRINCIPAL = ['), FRONT.indexOf('const NAV_PRINCIPAL_ITENS'));
  const itens = [...nav.matchAll(/\['(\/[^']*)', '([^']+)'/g)].map((m) => m[2] + '=' + m[1]);
  expect(itens.join('|') === 'EMBARQUE=/minha-escala|VAGAS=/vagas|DO CONVÉS=/do-conves|RADAR=/radar-offshore|NOTÍCIAS=/noticias|CARREIRA=/carreiras', itens.join('|'));
  expect(FRONT.includes('${NAV_PRINCIPAL_ITENS}') && FRONT.includes("NAV_PRINCIPAL_ITENS +\n    '<div class=\"nav-mais\" id=\"navMaisHub\">'"), 'Home e páginas internas usam o mesmo menu');
  expect(!FRONT.includes('class="shop-btn" href='), 'loja fora do topo');
});
test('/noticias: vitrine real com ATÉ 10, mesmo critério do índice, sem paginação', () => {
  expect(FRONT.includes('const NOTICIAS_VITRINE_MAX = 10;') && FRONT.includes('if (out.length >= NOTICIAS_VITRINE_MAX) break;'), 'teto 10');
  const sel = FRONT.slice(FRONT.indexOf('function selecionarVitrineNoticias('), FRONT.indexOf('async function paginaNoticias('));
  expect(sel.includes('noticiaNoIndice(n, resolverCamadaEditorial(n))') && sel.includes('ehMateriaThin(n, null)') && sel.includes('textoEmIngles(n.title)'), 'gate');
  expect(!/pagina=|offset=|\?p=/.test(FRONT.slice(FRONT.indexOf('async function paginaNoticias('), FRONT.indexOf('function homeSsrMarkup('))), 'paginação');
  expect(FRONT.includes('if (url.pathname === "/noticias") {') && !FRONT.includes('Response.redirect("https://ownews.com.br/#ultimas", 301)'), 'rota');
});
test('newsletter descontinuada (05/12/2026): fora da Home, /newsletter → Home, inscrição 410, cancelamento preservado', () => {
  expect(!MAIN.includes('nlHomeForm') && !MAIN.includes('class="newsletter"') && !FRONT.includes('.nl-home-form{') && !FRONT.includes("getElementById('newsletterBtn')"));
  expect(FRONT.includes('if (url.pathname === "/newsletter" || url.pathname.startsWith("/newsletter/edicao/")) return Response.redirect("https://ownews.com.br/", 301);'), '/newsletter');
  expect(FRONT.includes('url.pathname === "/newsletter/cancelar"') && !FRONT.includes('function nlRenderLanding('), 'cancelamento / landing');
});
// 05/12/2026: limpeza pedida pelo dono — duplicados do topo, bloco social repetido e OW Lab (projeto não publicado).
test('topo sem Área Pessoal duplicada nem card Redes Sociais; sem "Siga o offshore de perto"; sem OW Lab', () => {
  expect(!MAIN.includes('id="centralHomeCta"') && !MAIN.includes('access-card-social') && !MAIN.includes('id="baiaSocial"') && !FRONT.includes('OW <span>Lab</span>'));
  expect(MAIN.includes('id="accessRow"') && MAIN.includes('id="radarHomeCta"'), 'atalhos e Radar continuam');
});
test('Central Offshore no celular: 2 colunas de links, toque ≥ 44 px, nada escondido', () => {
  expect(FRONT.includes('@media(min-width:360px) and (max-width:699px){#carreiras .cof-grid{gap:10px}') && FRONT.includes('#carreiras .cof-links a{align-items:center;min-height:44px;'));
  const m = FRONT.match(/@media\(min-width:360px\) and \(max-width:699px\)\{#carreiras[^\n]*/)[0];
  expect(!/display:none|font-size/.test(m), 'não esconde nem reduz fonte');
});

console.log('\n' + pass + ' passaram, ' + fail + ' falharam');
process.exit(fail ? 1 : 0);
