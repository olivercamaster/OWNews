#!/usr/bin/env node
/* Do Convés — preparação automática dos capítulos, no BUILD (23/12/2026).
 * Roda como 1º passo de tests/run_all.sh (o build da Cloudflare antes do `wrangler deploy`) e localmente.
 * Publicar um capítulo novo = criar do-conves/episodios/<slug>.js. Nada mais precisa ser rodado à mão:
 *   1. do-conves/episodios/index.js é regenerado a partir dos arquivos da pasta (o worker importa a lista);
 *   2. a imagem de apresentação (Open Graph 1200×630) de TODO capítulo é desenhada aqui, sem navegador:
 *      satori (layout → SVG) + resvg-wasm (SVG → PNG), com as fontes do site (OFL) guardadas no repositório.
 *      Tipográfica: título aprovado, número permanente, categoria e autor lidos da PRÓPRIA página renderizada
 *      pelo worker — nada reescrito, nada de IA. O arquivo vai para public/ e sobe junto no deploy.
 * Número, categoria, pergunta, 5 artes, metadados, navegação e inteligência saem do próprio arquivo do capítulo
 * (ver do-conves/colecao.js e docs/DO-CONVES-PUBLICAR-CAPITULO.md); os testes do run_all conferem tudo depois. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(AQUI, '..', '..');
const EPS = path.join(RAIZ, 'do-conves', 'episodios');
const SAIDA = path.join(RAIZ, 'public', 'img', 'do-conves', 'og');
const FONTES = path.join(AQUI, 'fontes');

/* ---------- 1. lista de episódios (do-conves/episodios/index.js) ---------- */
export function indiceEpisodios(arquivos) {
  const lista = arquivos.filter((f) => /^[a-z0-9-]+\.js$/.test(f) && f !== 'index.js').sort();
  return '// GERADO por do-conves/publicacao/preparar.mjs (roda no build). Não editar à mão:\n' +
    '// para publicar um capítulo, basta criar do-conves/episodios/<slug>.js.\n' +
    lista.map((f, i) => "import e" + i + " from './" + f + "';").join('\n') + '\n' +
    'export default [' + lista.map((f, i) => 'e' + i).join(', ') + '];\n';
}

/* ---------- 2. imagem de apresentação ---------- */
const h = (type, style, children) => ({ type, props: { style, children } });
export function layoutOg({ titulo, num, cat }) {
  const tam = titulo.length > 60 ? 58 : titulo.length > 38 ? 66 : 76;
  return h('div', { width: 1200, height: 630, display: 'flex', position: 'relative', background: '#0a1824', color: '#f4f7fa', fontFamily: 'Archivo' }, [
    h('div', { position: 'absolute', left: 28, top: 28, width: 1144, height: 574, border: '1px solid rgba(216,180,106,0.28)', borderRadius: 22 }),
    h('div', { position: 'absolute', right: 52, bottom: -70, fontFamily: 'Source Serif 4', fontSize: 430, lineHeight: 1, color: 'rgba(244,247,250,0.045)', letterSpacing: -8 }, num),
    h('div', { position: 'absolute', left: 84, right: 84, top: 82, bottom: 76, display: 'flex', flexDirection: 'column' }, [
      h('div', { display: 'flex', fontSize: 21, fontWeight: 800, letterSpacing: 4.2, color: '#d8b46a' }, [
        h('span', {}, 'DO CONVÉS · CAPÍTULO ' + num),
        cat ? h('span', { color: '#9fb4c4', fontWeight: 700, marginLeft: 10 }, '· ' + cat.toUpperCase()) : null
      ].filter(Boolean)),
      h('div', { width: 64, height: 3, background: '#d8b46a', marginTop: 26, marginBottom: 30 }),
      h('div', { fontFamily: 'Source Serif 4', fontSize: tam, lineHeight: 1.08, letterSpacing: -0.9, maxWidth: 900 }, titulo),
      h('div', { marginTop: 'auto', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }, [
        h('div', { display: 'flex', flexDirection: 'column' }, [
          h('span', { fontSize: 27, fontWeight: 700 }, 'Oliver Camacam'),
          h('span', { fontSize: 20, fontWeight: 700, color: '#9fb4c4' }, 'Profissional offshore desde 2009')
        ]),
        h('div', { display: 'flex', fontSize: 40, fontWeight: 800, letterSpacing: -0.8 }, [h('span', {}, 'OW'), h('span', { color: '#1e90ff' }, 'News')])
      ])
    ])
  ]);
}

const des = (t) => t.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
export function dadosDaPagina(html) {
  return {
    titulo: des((html.match(/<h1>([^<]+)<\/h1>/) || [])[1] || ''),
    num: (html.match(/class="dc-cap-num">Capítulo (\d+)</) || [])[1] || '',
    cat: des((html.match(/class="dc-cap-cat">([^<]+)</) || [])[1] || '')
  };
}

async function main() {
  fs.writeFileSync(path.join(EPS, 'index.js'), indiceEpisodios(fs.readdirSync(EPS)));
  const require = createRequire(import.meta.url);
  const satori = (await import('satori')).default;
  const { Resvg, initWasm } = await import('@resvg/resvg-wasm');
  await initWasm(fs.readFileSync(require.resolve('@resvg/resvg-wasm/index_bg.wasm')));
  const fontes = [
    { name: 'Source Serif 4', data: fs.readFileSync(path.join(FONTES, 'SourceSerif4-Bold.ttf')), weight: 700, style: 'normal' },
    { name: 'Archivo', data: fs.readFileSync(path.join(FONTES, 'Archivo-Bold.ttf')), weight: 700, style: 'normal' },
    { name: 'Archivo', data: fs.readFileSync(path.join(FONTES, 'Archivo-ExtraBold.ttf')), weight: 800, style: 'normal' }
  ];
  globalThis.caches = globalThis.caches || { default: { match: async () => undefined, put: async () => {} } };
  const W = (await import(pathToFileURL(path.join(RAIZ, 'worker.js')).href)).default;
  fs.mkdirSync(SAIDA, { recursive: true });
  // todos os capítulos publicados: os da página /do-conves (fonte única)
  const idx = await (await W.fetch(new Request('https://ownews.com.br/do-conves'), {}, { waitUntil() {} })).text();
  const lista = [...new Set([...idx.matchAll(/<li class="dc-cap[^"]*" data-ep="([a-z0-9-]+)"/g)].map((m) => m[1]))];
  if (!lista.length) throw new Error('nenhum capítulo encontrado em /do-conves');
  for (const slug of lista) {
    const r = await W.fetch(new Request('https://ownews.com.br/do-conves/' + slug), {}, { waitUntil() {} });
    const d = dadosDaPagina(await r.text());
    if (r.status !== 200 || !d.titulo || !d.num) throw new Error('capítulo sem título/número: ' + slug);
    const svg = await satori(layoutOg(d), { width: 1200, height: 630, fonts: fontes });
    const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
    fs.writeFileSync(path.join(SAIDA, slug + '.png'), png);
    console.log('og ' + d.num + ' ' + slug + ' (' + Math.round(png.length / 1024) + ' KB)');
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error('preparar capítulos: ' + (e && e.stack || e)); process.exit(1); });
