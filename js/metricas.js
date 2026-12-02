/* Alavanca — registro declarativo de métricas
 *
 * Cada métrica sabe gerar sua série semanal (e o valor mensal) para qualquer recorte da mesa.
 * Tipos:
 *   fluxo   soma no período (receita, volume)
 *   taxa    razão entre fluxos (ROA)
 *   saldo   fluxo que pode ser negativo (captação líquida = aplicações − resgates)
 *   estoque posição no fim do período (custódia, clientes ativos)
 * O prazo só existe nas boletas: custódia, resgates e clientes ignoram o filtro de prazo.
 */
(function (A) {
  'use strict';
  const U = A.util;

  let celulasSemana = null, celulasMes = null, resgSemana = null, resgMes = null;

  function parse(mapa, campos) {
    const out = new Map();
    mapa.forEach((m, t) => {
      const arr = [];
      m.forEach((v, k) => {
        const partes = k.split('|');
        const cel = {};
        campos.forEach((c, i) => { cel[c] = c === 'prazo' ? +partes[i] : partes[i]; });
        if (typeof v === 'number') cel.valor = v; else Object.assign(cel, v);
        arr.push(cel);
      });
      out.set(t, arr);
    });
    return out;
  }

  function preparar() {
    if (celulasSemana) return;
    const D = A.dados;
    celulasSemana = parse(D.cuboFluxo, ['produto', 'prazo', 'segmento', 'canal']);
    celulasMes = parse(D.mesFluxo, ['produto', 'prazo', 'segmento', 'canal']);
    resgSemana = parse(D.cuboResgate, ['produto', 'segmento', 'canal']);
    resgMes = parse(D.mesResgate, ['produto', 'segmento', 'canal']);
  }

  const casa = (cel, esc) => !esc || A.impacto.casa(cel, esc);
  const semPrazo = (esc) => (esc ? { ...esc, prazos: [] } : null);

  function fluxo(mapa, t, esc) {
    let receita = 0, volume = 0, n = 0;
    for (const c of mapa.get(t) || []) if (casa(c, esc)) { receita += c.receita; volume += c.volume; n += c.n; }
    return { receita, volume, n };
  }
  function resgate(mapa, t, esc) {
    let v = 0;
    for (const c of mapa.get(t) || []) if (casa(c, esc)) v += c.valor;
    return v;
  }
  function custodia(foto, esc) {
    if (!foto) return 0;
    let v = 0;
    foto.cust.forEach((valor, k) => {
      const [segmento, canal, produto] = k.split('|');
      if (casa({ segmento, canal, produto }, esc)) v += valor;
    });
    return v;
  }
  function clientes(foto, esc) {
    if (!foto) return 0;
    const P = A.dados.PRODUTOS;
    const mascara = esc && esc.produtos?.length ? esc.produtos.reduce((m, p) => m | P[p].bit, 0) : 127;
    let n = 0;
    foto.cli.forEach((mm, k) => {
      const [segmento, canal] = k.split('|');
      if (!casa({ segmento, canal }, esc)) return;
      mm.forEach((qtd, mask) => { if (mask & mascara) n += qtd; });
    });
    return n;
  }

  /* fotos semanais: se faltar a da semana (semana sem dia útil), usa a anterior */
  function fotoSemana(s) {
    const F = A.dados.fotosSemana;
    for (let t = s, i = 0; i < 3; t = U.addDias(t, -7), i++) if (F.has(t)) return F.get(t);
    return null;
  }

  const METRICAS = [
    {
      id: 'receita', nome: 'Receita', curto: 'Receita', tipo: 'fluxo',
      semana: (esc, s) => fluxo(celulasSemana, s, esc).receita,
      mes: (esc, ym) => fluxo(celulasMes, ym, esc).receita,
      formato: (v) => U.brlCompacto(v),
    },
    {
      id: 'volume', nome: 'Volume aplicado', curto: 'Volume', tipo: 'fluxo',
      semana: (esc, s) => fluxo(celulasSemana, s, esc).volume,
      mes: (esc, ym) => fluxo(celulasMes, ym, esc).volume,
      formato: (v) => U.brlCompacto(v),
    },
    {
      id: 'roa', nome: 'ROA (receita / volume)', curto: 'ROA', tipo: 'taxa',
      semana: (esc, s) => { const f = fluxo(celulasSemana, s, esc); return f.volume ? (f.receita / f.volume) * 10000 : 0; },
      mes: (esc, ym) => { const f = fluxo(celulasMes, ym, esc); return f.volume ? (f.receita / f.volume) * 10000 : 0; },
      formato: (v) => `${U.num(v, 1)} bps`,
    },
    {
      id: 'captacao', nome: 'Captação líquida', curto: 'Captação', tipo: 'saldo',
      semana: (esc, s) => fluxo(celulasSemana, s, semPrazo(esc)).volume - resgate(resgSemana, s, semPrazo(esc)),
      mes: (esc, ym) => fluxo(celulasMes, ym, semPrazo(esc)).volume - resgate(resgMes, ym, semPrazo(esc)),
      formato: (v) => U.brlCompacto(v),
    },
    {
      id: 'custodia', nome: 'Custódia em renda fixa', curto: 'Custódia', tipo: 'estoque',
      semana: (esc, s) => custodia(fotoSemana(s), semPrazo(esc)),
      mes: (esc, ym) => custodia(A.dados.fotosMes.get(ym), semPrazo(esc)),
      formato: (v) => U.brlCompacto(v),
    },
    {
      id: 'clientes', nome: 'Clientes ativos', curto: 'Clientes', tipo: 'estoque',
      semana: (esc, s) => clientes(fotoSemana(s), semPrazo(esc)),
      mes: (esc, ym) => clientes(A.dados.fotosMes.get(ym), semPrazo(esc)),
      formato: (v) => U.num(v),
    },
  ];
  const POR_ID = Object.fromEntries(METRICAS.map((m) => [m.id, m]));

  A.metricas = {
    LISTA: METRICAS,
    get: (id) => POR_ID[id] || POR_ID.receita,
    preparar,
    semanas(de, ate) {
      const out = [];
      for (let s = U.semana(de); s <= ate; s = U.addDias(s, 7)) out.push(s);
      return out;
    },
    serie(id, esc, semanas) {
      preparar();
      const m = POR_ID[id];
      return semanas.map((s) => m.semana(esc, s));
    },
    mensal(id, esc, ym) {
      preparar();
      return POR_ID[id].mes(esc, ym);
    },
    boletasSemana(esc, s) {
      preparar();
      return fluxo(celulasSemana, s, esc).n;
    },
    resgatesMes: (esc, ym) => { preparar(); return resgate(resgMes, ym, semPrazo(esc)); },
    aplicacoesMes: (esc, ym) => { preparar(); return fluxo(celulasMes, ym, semPrazo(esc)).volume; },
    rendimentoMes(esc, ym) {
      const m = A.dados.mesRendimento.get(ym);
      if (!m) return 0;
      let v = 0;
      m.forEach((valor, k) => {
        const [segmento, canal, produto] = k.split('|');
        if (casa({ segmento, canal, produto }, semPrazo(esc))) v += valor;
      });
      return v;
    },
    porProdutoSemana(esc, s) {
      preparar();
      const m = {};
      for (const c of celulasSemana.get(s) || []) {
        if (!casa(c, esc)) continue;
        m[c.produto] = m[c.produto] || { receita: 0, volume: 0 };
        m[c.produto].receita += c.receita; m[c.produto].volume += c.volume;
      }
      return m;
    },
  };
})(window.Alavanca);
