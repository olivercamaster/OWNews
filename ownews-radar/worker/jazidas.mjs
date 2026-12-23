/**
 * Jazidas compartilhadas da ANP (Quality First 1.0, 21/12/2026).
 *
 * A ANP registra a produção da Cessão Onerosa e do Excedente da Cessão Onerosa como dois "campos":
 * BÚZIOS (contrato C_Onerosa_2010) e BÚZIOS_ECO (contrato Búzios_EXC, partilha). Os poços são os
 * mesmos nos dois registros (a produção de cada poço é repartida entre os contratos). A página
 * "Campo de Búzios" mostrava só a parcela da Cessão Onerosa — em out/2026, 289 mil bbl/d de um
 * total de 1,108 milhão (BÚZIOS + BÚZIOS_ECO = ao que o boletim mensal da ANP atribui ao campo).
 *
 * Aqui o campo-base passa a exibir o total da jazida (soma mês a mês dos registros oficiais da
 * ANP), com a divisão por contrato visível. Poços: o MAIOR dos dois registros, nunca a soma —
 * são os mesmos poços. Nenhum valor é estimado: só somas de linhas oficiais do mesmo mês.
 * O registro "_Eco" continua acessível (noindex) e aponta para o total.
 */
const ECO = /_eco$/i;
const chave = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();

function somarSeries(a, b) {
  const m = new Map();
  for (const x of [...(a || []), ...(b || [])]) {
    const y = m.get(x.mes) || { mes: x.mes, petroleo_bbl_d: 0, gas_mil_m3_d: 0, pocos: 0 };
    y.petroleo_bbl_d += x.petroleo_bbl_d || 0;
    y.gas_mil_m3_d = Math.round((y.gas_mil_m3_d + (x.gas_mil_m3_d || 0)) * 10) / 10;
    y.pocos = Math.max(y.pocos, x.pocos || 0);
    m.set(x.mes, y);
  }
  return [...m.values()].sort((p, q) => p.mes.localeCompare(q.mes));
}

function somarMes(a, b) {
  if (!a) return b || null;
  if (!b) return a;
  if (a.mes !== b.mes) return a.mes > b.mes ? a : b; // meses diferentes: nunca somar competências distintas
  return { mes: a.mes, petroleo_bbl_d: (a.petroleo_bbl_d || 0) + (b.petroleo_bbl_d || 0), gas_mil_m3_d: Math.round(((a.gas_mil_m3_d || 0) + (b.gas_mil_m3_d || 0)) * 10) / 10, pocos: Math.max(a.pocos || 0, b.pocos || 0) };
}

const parte = (c, rotulo) => ({ id: c.id, slug: c.slug, nome: c.nome, nome_anp: c.nome_anp, contrato: c.contrato || null, rodada: c.rodada || null, rotulo, producao: c.producao || null, concessionarios: c.concessionarios || [] });

/** Devolve uma cópia de `campos` em que cada campo-base com registro "_Eco" exibe o total da jazida. */
export function combinarJazidas(campos) {
  if (!Array.isArray(campos)) return campos;
  const porNome = new Map(campos.map((c) => [chave(c.nome_anp || c.nome), c]));
  return campos.map((c) => {
    const n = chave(c.nome_anp || c.nome);
    if (ECO.test(n)) {
      const base = porNome.get(n.replace(/_ECO$/, ''));
      return base ? { ...c, jazida_base: { slug: base.slug, nome: base.nome } } : c;
    }
    const eco = porNome.get(`${n}_ECO`);
    if (!eco) return c;
    return {
      ...c,
      producao: somarMes(c.producao, eco.producao),
      serie: somarSeries(c.serie, eco.serie),
      jazida: { partes: [parte(c, 'Cessão Onerosa'), parte(eco, 'Excedente da Cessão Onerosa (partilha)')] },
    };
  });
}

/** Ranking "maiores campos": total da jazida no campo-base; registros "_Eco" saem (já estão somados). */
export function rankingCampos(itens, campos) {
  if (!Array.isArray(itens)) return itens;
  const porId = new Map((campos || []).map((c) => [c.id, c]));
  return itens
    .filter((x) => !porId.get(x.id)?.jazida_base)
    .map((x) => { const c = porId.get(x.id); return c && c.jazida && c.producao ? { ...x, petroleo_bbl_d: c.producao.petroleo_bbl_d, gas_mil_m3_d: c.producao.gas_mil_m3_d, pocos: c.producao.pocos } : x; })
    .sort((a, b) => (b.petroleo_bbl_d || 0) - (a.petroleo_bbl_d || 0));
}

/**
 * Queda atípica: último mês abaixo de 30% da mediana dos meses anteriores da série. Não corrige nem
 * esconde o dado oficial — só avisa o leitor de que o número destoa do histórico.
 */
export function quedaAtipica(serie) {
  const s = (serie || []).filter((x) => Number.isFinite(x.petroleo_bbl_d));
  if (s.length < 4) return false;
  const ult = s[s.length - 1].petroleo_bbl_d;
  const ant = s.slice(0, -1).map((x) => x.petroleo_bbl_d).sort((a, b) => a - b);
  const med = ant[Math.floor(ant.length / 2)];
  return med >= 5000 && ult < med * 0.3;
}
