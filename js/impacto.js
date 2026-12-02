/* Alavanca — motor de impacto
 *
 *  - casa / intersecta: regras de recorte (lista vazia = todos)
 *  - did: diferenças-em-diferenças para qualquer métrica do registro, com IC 95% por bootstrap
 *    (base de 12 a 26 semanas antes do início; janela aberta não declara resultado)
 *  - scorecard e guardrails: todas as métricas da iniciativa, com limites de proteção
 *  - poder: efeito mínimo detectável (MDE) e semanas necessárias, a partir do histórico
 *  - preTendencia: teste placebo no período anterior ao início
 *  - sugerirControle: recortes candidatos ordenados pelo MDE que dariam
 *  - decompor: variação da receita em volume, mix e spread
 *  - gate: checklist que libera a passagem de Plan para Do
 *  - conflitos: iniciativas que disputam o mesmo recorte no mesmo período
 */
(function (A) {
  'use strict';
  const U = A.util;
  const Z = 2.8; /* 1,96 (95% de confiança) + 0,84 (80% de poder) */

  const DIMENSOES = [
    ['produtos', 'produto'],
    ['segmentos', 'segmento'],
    ['canais', 'canal'],
    ['prazos', 'prazo'],
  ];

  function semente(texto) {
    let a = 0;
    for (const ch of texto) a = (Math.imul(a, 31) + ch.charCodeAt(0)) | 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* dimensão ausente no registro (ex.: prazo de um resgate) não filtra */
  function casa(op, esc) {
    if (!esc) return false;
    for (const [campo, chave] of DIMENSOES) {
      const lista = esc[campo];
      if (op[chave] === undefined) continue;
      if (lista && lista.length && !lista.includes(op[chave])) return false;
    }
    return true;
  }

  function escopoVazio(esc) {
    return !esc || DIMENSOES.every(([c]) => !esc[c] || !esc[c].length);
  }

  function intersecta(a, b) {
    if (!a || !b) return false;
    return DIMENSOES.every(([c]) => {
      const la = a[c] || [], lb = b[c] || [];
      if (!la.length || !lb.length) return true;
      return la.some((x) => lb.includes(x));
    });
  }

  function igual(a, b) {
    if (!a || !b) return false;
    return DIMENSOES.every(([c]) => [...(a[c] || [])].sort().join() === [...(b[c] || [])].sort().join());
  }

  function descreverEscopo(esc) {
    if (!esc) return 'não definido';
    const P = A.dados.PRODUTOS;
    const partes = [];
    if (esc.produtos?.length) partes.push(esc.produtos.map((p) => P[p].nome).join(', '));
    if (esc.prazos?.length) partes.push(esc.prazos.map((p) => `${p} ano${p > 1 ? 's' : ''}`).join(', '));
    if (esc.segmentos?.length) partes.push(esc.segmentos.join(', '));
    if (esc.canais?.length) partes.push(`canal ${esc.canais.join(', ')}`);
    return partes.length ? partes.join('; ') : 'toda a mesa';
  }

  function agregar(lista, esc, de, ate, campo) {
    let total = 0, receita = 0, volume = 0, n = 0;
    for (const o of lista) {
      if (o.data < de || o.data > ate || (esc && !casa(o, esc))) continue;
      n++;
      if (campo) total += o[campo];
      else { receita += o.receita; volume += o.volume; }
    }
    return campo ? { total, n } : { receita, volume, n, roa: volume ? receita / volume : 0 };
  }

  /* ---------- janelas em semanas completas ---------- */
  function ultimaSemanaCompleta() {
    const base = A.dados.DATA_BASE;
    return U.diasEntre(U.semana(base), base) < 4 ? U.addDias(U.semana(base), -7) : U.semana(base);
  }

  function janelas(ini) {
    const base = A.dados.DATA_BASE;
    if (!ini.inicio || !ini.fim || ini.inicio >= ini.fim) return { status: 'sem-janela' };
    if (ini.inicio > base) return { status: 'futuro' };
    const posIni = U.semana(ini.inicio);
    const limite = ultimaSemanaCompleta();
    const posUlt = U.semana(ini.fim) < limite ? U.semana(ini.fim) : limite;
    const pos = A.metricas.semanas(posIni, posUlt);
    if (pos.length < 2) return { status: 'cedo' };
    const disponiveis = Math.floor(U.diasEntre(A.dados.INICIO, posIni) / 7);
    const semPre = Math.max(4, Math.min(Math.max(12, pos.length), 26, disponiveis));
    const pre = A.metricas.semanas(U.addDias(posIni, -7 * semPre), U.addDias(posIni, -1));
    return {
      status: 'ok', parcial: ini.fim > base, pre, pos,
      preIni: pre[0], posIni, posFim: U.addDias(posUlt, 6), semPre: pre.length, semPos: pos.length,
    };
  }

  /* ---------- estimador ---------- */
  function estimar(T0, C0, T1, C1, tipo, sorteio, bT, bC) {
    const m = (a) => U.media(a);
    const calc = (t0, c0, t1, c1) => {
      if (tipo === 'saldo') return ((m(t1) - m(t0)) / bT - (m(c1) - m(c0)) / bC) * T1.length;
      const a0 = m(t0), b0 = m(c0), b1 = m(c1);
      if (a0 <= 0 || b0 <= 0 || b1 <= 0) return NaN;
      return (m(t1) / a0) / (b1 / b0) - 1;
    };
    const efeito = calc(T0, C0, T1, C1);
    const amostras = [];
    const idx = (n) => Math.floor(sorteio() * n);
    for (let k = 0; k < 800; k++) {
      const t0 = [], c0 = [], t1 = [], c1 = [];
      for (let i = 0; i < T0.length; i++) { const x = idx(T0.length); t0.push(T0[x]); c0.push(C0[x]); }
      for (let i = 0; i < T1.length; i++) { const x = idx(T1.length); t1.push(T1[x]); c1.push(C1[x]); }
      const v = calc(t0, c0, t1, c1);
      if (isFinite(v)) amostras.push(v);
    }
    amostras.sort((a, b) => a - b);
    const ic = amostras.length ? [amostras[Math.floor(amostras.length * 0.025)], amostras[Math.floor(amostras.length * 0.975)]] : [NaN, NaN];
    return { efeito, ic };
  }

  const veredito = (ic) => (ic[0] > 0 ? 'positivo' : ic[1] < 0 ? 'negativo' : 'inconclusivo');

  const cache = new Map();
  const chave = (ini, extra) => [ini.id, extra, JSON.stringify(ini.escopo), JSON.stringify(ini.controle), ini.inicio, ini.fim, ini.efeitoMinimo].join('§');

  function did(ini, metricaId) {
    const id = metricaId || ini.kpi || 'receita';
    const k = chave(ini, `did:${id}`);
    if (cache.has(k)) return cache.get(k);
    const r = didCalc(ini, id);
    cache.set(k, r);
    return r;
  }

  function didCalc(ini, id) {
    const j = janelas(ini);
    if (j.status !== 'ok') return j;
    if (escopoVazio(ini.controle)) return { status: 'sem-controle' };
    const M = A.metricas, met = M.get(id);
    const T0 = M.serie(id, ini.escopo, j.pre), C0 = M.serie(id, ini.controle, j.pre);
    const T1 = M.serie(id, ini.escopo, j.pos), C1 = M.serie(id, ini.controle, j.pos);
    let bT = 1, bC = 1;
    if (met.tipo === 'saldo') {
      bT = U.media(M.serie('custodia', ini.escopo, j.pre));
      bC = U.media(M.serie('custodia', ini.controle, j.pre));
      if (!bT || !bC) return { status: 'sem-base' };
    }
    const { efeito, ic } = estimar(T0, C0, T1, C1, met.tipo, semente(ini.id + id), bT, bC);
    if (!isFinite(efeito)) return { status: 'sem-dados' };

    const mT0 = U.media(T0), mT1 = U.media(T1), mC0 = U.media(C0), mC1 = U.media(C1);
    let incremental;
    if (met.tipo === 'saldo') incremental = efeito * bT;
    else if (met.tipo === 'fluxo') { const s = U.soma(T1); incremental = s - s / (1 + efeito); }
    else incremental = mT1 - mT1 / (1 + efeito);

    /* janela ainda aberta: não declara vencedor (evita "espiar" o resultado antes do fim) */
    const v = j.parcial ? 'parcial' : veredito(ic);
    const Ts = [...T0, ...T1], Cs = [...C0, ...C1];
    const serie = [...j.pre, ...j.pos].map((s, i) => ({
      x: s,
      tratado: met.tipo === 'saldo' ? (Ts[i] / bT) * 100 : mT0 ? (Ts[i] / mT0) * 100 : 0,
      controle: met.tipo === 'saldo' ? (Cs[i] / bC) * 100 : mC0 ? (Cs[i] / mC0) * 100 : 0,
    }));

    return {
      status: 'ok', ...j, metrica: id, tipo: met.tipo,
      medias: { mT0, mT1, mC0, mC1 }, bases: { bT, bC },
      variacaoTratado: met.tipo === 'saldo' ? null : mT0 ? mT1 / mT0 - 1 : 0,
      variacaoControle: met.tipo === 'saldo' ? null : mC0 ? mC1 / mC0 - 1 : 0,
      efeito, ic, incremental, veredito: v,
      atingiuMeta: id === (ini.kpi || 'receita') && ini.efeitoMinimo != null && v === 'positivo' && efeito >= ini.efeitoMinimo,
      serie,
    };
  }

  function formatarEfeito(r) {
    if (r.tipo === 'saldo') return `${U.pct(r.efeito)} da custódia`;
    return U.pct(r.efeito);
  }

  function formatarIncremental(r) {
    if (r.metrica === 'clientes') return `${r.incremental >= 0 ? '+' : ''}${U.num(r.incremental)} clientes`;
    if (r.metrica === 'roa') return `${r.incremental >= 0 ? '+' : ''}${U.num(r.incremental, 1)} bps`;
    return (r.incremental >= 0 ? '+' : '') + U.brlCompacto(r.incremental);
  }

  /* ---------- guardrails e scorecard ---------- */
  function guardrails(ini) {
    return (ini.guardrails || []).map((g) => {
      const r = did(ini, g.metrica);
      let status = 'sem-leitura';
      if (r.status === 'ok') {
        if (r.efeito < -g.queda && r.ic[1] < 0) status = 'violado';
        else if (r.efeito < -g.queda || (r.ic[1] < 0 && r.ic[0] < -g.queda)) status = 'atencao';
        else status = 'ok';
      }
      return { ...g, r, status };
    });
  }

  function scorecard(ini) {
    const prim = ini.kpi || 'receita';
    const gs = new Map((ini.guardrails || []).map((g) => [g.metrica, g]));
    const ordem = ['principal', 'protecao', 'monitorada'];
    return A.metricas.LISTA.map((m) => ({
      metrica: m, papel: m.id === prim ? 'principal' : gs.has(m.id) ? 'protecao' : 'monitorada',
      guardrail: gs.get(m.id) || null, r: did(ini, m.id),
    })).sort((a, b) => ordem.indexOf(a.papel) - ordem.indexOf(b.papel));
  }

  /* ---------- poder: efeito mínimo detectável ---------- */
  function historico(ini) {
    const limite = ultimaSemanaCompleta();
    const ref = ini.inicio && U.semana(ini.inicio) <= limite ? U.addDias(U.semana(ini.inicio), -7) : limite;
    const ini0 = U.semana(A.dados.INICIO);
    const de = U.addDias(ref, -7 * 25) < ini0 ? ini0 : U.addDias(ref, -7 * 25);
    return A.metricas.semanas(de, ref);
  }

  function difsHistoricas(escopo, controle, id, semanas) {
    const M = A.metricas, met = M.get(id);
    const T = M.serie(id, escopo, semanas), C = M.serie(id, controle, semanas);
    if (met.tipo === 'saldo') {
      const bT = U.media(M.serie('custodia', escopo, semanas)) || 1, bC = U.media(M.serie('custodia', controle, semanas)) || 1;
      return { d: T.map((t, i) => t / bT - C[i] / bC), T, C };
    }
    return { d: T.map((t, i) => Math.log((t + 1) / (C[i] + 1))), T, C };
  }

  function correlacao(a, b) {
    const ma = U.media(a), mb = U.media(b);
    let num = 0, da = 0, db = 0;
    for (let i = 0; i < a.length; i++) { num += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; }
    return da && db ? num / Math.sqrt(da * db) : 0;
  }

  function poder(ini, metricaId, controle) {
    const id = metricaId || ini.kpi || 'receita';
    const ctrl = controle || ini.controle;
    if (escopoVazio(ini.escopo) || escopoVazio(ctrl)) return null;
    const k = chave({ ...ini, controle: ctrl }, `poder:${id}`);
    if (cache.has(k)) return cache.get(k);
    const met = A.metricas.get(id);
    const sem = historico(ini);
    const { d, T, C } = difsHistoricas(ini.escopo, ctrl, id, sem);
    const sd = Math.sqrt(U.variancia(d));
    const semJanela = ini.inicio && ini.fim && ini.inicio < ini.fim ? Math.max(1, Math.round((U.diasEntre(ini.inicio, ini.fim) + 1) / 7)) : 8;
    const mdeDe = (n) => {
      const semPre = Math.min(26, Math.max(12, n));
      const x = Z * sd * Math.sqrt(1 / semPre + 1 / n);
      return met.tipo === 'saldo' ? x * n : Math.exp(x) - 1;
    };
    const mde = mdeDe(semJanela);
    let necessarias = null;
    if (ini.efeitoMinimo) for (let n = 2; n <= 52; n++) if (mdeDe(n) <= ini.efeitoMinimo) { necessarias = n; break; }
    const corr = correlacao(T.map((x) => Math.log(x + 1)), C.map((x) => Math.log(x + 1)));
    const r = { mde, semanas: semJanela, necessarias, suficiente: ini.efeitoMinimo ? mde <= ini.efeitoMinimo : null, corr, tipo: met.tipo };
    cache.set(k, r);
    return r;
  }

  const fmtMde = (p) => (p.tipo === 'saldo' ? `${U.pct(p.mde, 1, false)} da custódia` : U.pct(p.mde, 1, false));

  /* ---------- teste placebo no período anterior ---------- */
  function preTendencia(ini, metricaId) {
    const id = metricaId || ini.kpi || 'receita';
    const j = janelas(ini);
    if (j.status !== 'ok' || escopoVazio(ini.controle) || j.pre.length < 6) return null;
    const k = chave(ini, `placebo:${id}`);
    if (cache.has(k)) return cache.get(k);
    const M = A.metricas, met = M.get(id);
    const meio = Math.floor(j.pre.length / 2);
    const a = j.pre.slice(0, meio), b = j.pre.slice(meio);
    let bT = 1, bC = 1;
    if (met.tipo === 'saldo') { bT = U.media(M.serie('custodia', ini.escopo, j.pre)) || 1; bC = U.media(M.serie('custodia', ini.controle, j.pre)) || 1; }
    const r = estimar(M.serie(id, ini.escopo, a), M.serie(id, ini.controle, a), M.serie(id, ini.escopo, b), M.serie(id, ini.controle, b), met.tipo, semente(`${ini.id}placebo`), bT, bC);
    const out = { ...r, tipo: met.tipo, ok: !(r.ic[0] > 0 || r.ic[1] < 0) };
    cache.set(k, out);
    return out;
  }

  function saude(ini, todas) {
    const id = ini.kpi || 'receita';
    const itens = [];
    const pt = preTendencia(ini, id);
    const fe = (r) => (r.tipo === 'saldo' ? `${U.pct(r.efeito)} da custódia` : U.pct(r.efeito));
    if (pt) itens.push({ ok: pt.ok, texto: 'Escopo e controle andavam juntos antes do início',
      detalhe: pt.ok ? `Teste placebo na base: ${fe(pt)}, dentro do ruído.` : `Teste placebo na base deu ${fe(pt)}: o controle já se afastava do escopo antes da ação.` });
    const p = poder(ini, id);
    if (p && ini.efeitoMinimo) itens.push({ ok: p.suficiente, texto: 'Janela com poder para detectar o efeito mínimo',
      detalhe: `Com ${p.semanas} semanas, o menor efeito detectável é ${fmtMde(p)}${p.suficiente ? '' : p.necessarias ? `; seriam necessárias ${p.necessarias} semanas` : '; nem 52 semanas bastariam com este recorte'}.` });
    const j = janelas(ini);
    if (j.status === 'ok') {
      const nT = U.media(j.pos, (s) => A.metricas.boletasSemana(ini.escopo, s));
      const nC = U.media(j.pos, (s) => A.metricas.boletasSemana(ini.controle, s));
      itens.push({ ok: nT >= 8 && nC >= 8, texto: 'Volume de boletas suficiente', detalhe: `${U.num(nT, 0)} boletas por semana no escopo e ${U.num(nC, 0)} no controle.` });
    }
    const cf = conflitos(ini, todas);
    itens.push({ ok: !cf.length, texto: 'Sem outra iniciativa no mesmo recorte', detalhe: cf.length ? `Conflita com ${cf.map((c) => c.id).join(', ')}.` : 'Nenhuma sobreposição de escopo ou controle no período.' });
    return itens;
  }

  /* ---------- sugestão de grupo de controle ---------- */
  function sugerirControle(ini, todas) {
    if (escopoVazio(ini.escopo)) return [];
    const D = A.dados, E = ini.escopo;
    const cands = [];
    const variar = (campo, universo) => {
      const atuais = E[campo] || [];
      if (!atuais.length) return;
      const outros = universo.filter((x) => !atuais.includes(x));
      outros.forEach((o) => cands.push({ ...E, [campo]: [o] }));
      if (outros.length > 1) cands.push({ ...E, [campo]: outros });
    };
    variar('segmentos', Object.keys(D.SEGMENTOS));
    variar('canais', D.CANAIS);
    /* produto não varia: no mesmo público, outro produto costuma ser substituto e sofre canibalização */
    variar('prazos', D.PRAZOS);
    const ocupados = (todas || []).filter((o) => o.id !== ini.id && o.inicio && ini.inicio && ini.fim && !(o.fim < ini.inicio || o.inicio > ini.fim));
    const sem = historico(ini);
    return cands
      .filter((c) => !ocupados.some((o) => intersecta(o.escopo, c) || intersecta(o.controle, c)))
      .map((c) => {
        const n = U.media(sem.slice(-8), (s) => A.metricas.boletasSemana(c, s));
        const p = poder({ ...ini, id: `${ini.id || 'novo'}-cand` }, ini.kpi || 'receita', c);
        return { controle: c, descricao: descreverEscopo(c), n, poder: p };
      })
      .filter((c) => c.n >= 5 && c.poder && isFinite(c.poder.mde))
      .sort((a, b) => a.poder.mde - b.poder.mde)
      .slice(0, 3);
  }

  /* ---------- decomposição volume, mix e spread ---------- */
  function decompor(ini) {
    const j = janelas(ini);
    if (j.status !== 'ok') return j;
    const perimetro = { segmentos: ini.escopo.segmentos || [], canais: ini.escopo.canais || [] };
    const media = (semanas) => {
      const m = {};
      for (const s of semanas) {
        const pp = A.metricas.porProdutoSemana(perimetro, s);
        for (const k in pp) { m[k] = m[k] || { volume: 0, receita: 0 }; m[k].volume += pp[k].volume / semanas.length; m[k].receita += pp[k].receita / semanas.length; }
      }
      return m;
    };
    const p0 = media(j.pre), p1 = media(j.pos);
    const produtos = [...new Set([...Object.keys(p0), ...Object.keys(p1)])];
    const V0 = U.soma(produtos, (k) => p0[k]?.volume || 0), V1 = U.soma(produtos, (k) => p1[k]?.volume || 0);
    const R0 = U.soma(produtos, (k) => p0[k]?.receita || 0), R1 = U.soma(produtos, (k) => p1[k]?.receita || 0);
    let mix = 0, spread = 0;
    for (const k of produtos) {
      const a = p0[k] || { volume: 0, receita: 0 }, b = p1[k] || { volume: 0, receita: 0 };
      const w0 = V0 ? a.volume / V0 : 0, w1 = V1 ? b.volume / V1 : 0;
      const m1 = b.volume ? b.receita / b.volume : (a.volume ? a.receita / a.volume : 0);
      const m0 = a.volume ? a.receita / a.volume : m1;
      mix += V1 * (w1 - w0) * m0;
      spread += V1 * w1 * (m1 - m0);
    }
    const volume = V0 ? (V1 - V0) * (R0 / V0) : 0;
    const linhas = produtos.map((k) => {
      const r0 = p0[k]?.receita || 0, r1 = p1[k]?.receita || 0;
      return { produto: k, r0, r1, delta: r1 - r0, var: r0 ? r1 / r0 - 1 : NaN, alvo: (ini.escopo.produtos || []).includes(k) };
    }).sort((a, b) => b.r1 - a.r1);
    return { status: 'ok', perimetro, R0, R1, V0, V1, volume, mix, spread, linhas };
  }

  /* ---------- checklist do Plan ---------- */
  function gate(ini, todas) {
    const itens = [
      { id: 'hipotese', nivel: 'obrigatorio', texto: 'Hipótese escrita no formato "se fizermos X, Y muda Z%"', ok: (ini.hipotese || '').trim().length >= 30 },
      { id: 'alavanca', nivel: 'obrigatorio', texto: 'Alavanca escolhida', ok: !!ini.alavanca },
      { id: 'kpi', nivel: 'obrigatorio', texto: 'Métrica principal escolhida', ok: !!ini.kpi },
      { id: 'escopo', nivel: 'obrigatorio', texto: 'Escopo tratado definido', ok: !escopoVazio(ini.escopo) },
      { id: 'controle', nivel: 'obrigatorio', texto: 'Grupo de controle definido e sem sobreposição com o escopo', ok: !escopoVazio(ini.controle) && !igual(ini.escopo, ini.controle) && !intersecta(ini.escopo, ini.controle) },
      { id: 'janela', nivel: 'obrigatorio', texto: 'Janela com início antes do fim', ok: !!ini.inicio && !!ini.fim && ini.inicio < ini.fim },
      { id: 'minimo', nivel: 'obrigatorio', texto: 'Efeito mínimo que justifica a iniciativa', ok: ini.efeitoMinimo != null && ini.efeitoMinimo > 0 },
    ];
    const cf = conflitos(ini, todas || []);
    itens.push({ id: 'conflito', nivel: 'obrigatorio', ok: cf.length === 0,
      texto: cf.length ? `Sem conflito de recorte (conflita com ${cf.map((c) => c.id).join(', ')})` : 'Sem conflito de recorte com outras iniciativas' });
    const pronto = (id) => itens.find((i) => i.id === id).ok;
    const p = pronto('controle') && pronto('minimo') && pronto('janela') ? poder(ini) : null;
    itens.push({ id: 'poder', nivel: 'recomendado', ok: !!(p && p.suficiente),
      texto: p ? (p.suficiente ? `Janela detecta o efeito mínimo (MDE ${fmtMde(p)})` : `Janela curta para o efeito mínimo (MDE ${fmtMde(p)}${p.necessarias ? `; precisa de ${p.necessarias} semanas` : ''})`) : 'Janela com poder para detectar o efeito mínimo' });
    itens.push({ id: 'guardrails', nivel: 'recomendado', ok: (ini.guardrails || []).length > 0, texto: 'Pelo menos uma métrica de proteção' });
    itens.push({ id: 'kr', nivel: 'recomendado', ok: (ini.krs || []).length > 0, texto: 'Ligada a um resultado-chave (OKR)' });
    const obrig = itens.filter((i) => i.nivel === 'obrigatorio');
    return { itens, ok: obrig.every((i) => i.ok), feitos: obrig.filter((i) => i.ok).length, total: obrig.length };
  }

  function conflitos(ini, todas) {
    if (!ini.inicio || !ini.fim || escopoVazio(ini.escopo)) return [];
    return (todas || []).filter((o) => {
      if (o.id === ini.id || !o.inicio || !o.fim) return false;
      if (o.decisao?.tipo === 'encerrar' && o.decisao.data < ini.inicio) return false;
      if (o.fim < ini.inicio || o.inicio > ini.fim) return false;
      return intersecta(o.escopo, ini.escopo) || intersecta(o.escopo, ini.controle) || intersecta(ini.escopo, o.controle);
    });
  }

  /* ---------- evidências do SWOT (últimos 6 meses) ---------- */
  function evidencia(chaveEv) {
    const D = A.dados, ops = D.ops;
    const ate = D.DATA_BASE, de = U.addDias(ate, -182);
    const tot = agregar(ops, null, de, ate);
    switch (chaveEv) {
      case 'roaDebPrivate': {
        const d = agregar(ops, { produtos: ['DEB'], segmentos: ['Private'] }, de, ate);
        return `ROA de ${U.num(d.roa * 10000, 0)} bps contra ${U.num(tot.roa * 10000, 0)} bps da mesa`;
      }
      case 'assessorAltaRenda': {
        const a = agregar(ops, { segmentos: ['Alta Renda'], canais: ['Assessor'] }, de, ate);
        const t = agregar(ops, { segmentos: ['Alta Renda'] }, de, ate);
        return `${U.pct(a.volume / t.volume, 0, false)} do volume de Alta Renda passa por assessor`;
      }
      case 'lcaVarejo': {
        const l = agregar(ops, { produtos: ['LCA'], segmentos: ['Varejo'] }, de, ate);
        const v = agregar(ops, { segmentos: ['Varejo'] }, de, ate);
        return `LCA é ${U.pct(l.volume / v.volume, 0, false)} do volume do Varejo`;
      }
      case 'pesoPrivate': {
        const p = agregar(ops, { segmentos: ['Private'] }, de, ate);
        return `Private gera ${U.pct(p.receita / tot.receita, 0, false)} da receita da mesa`;
      }
      case 'isentosVarejo': {
        const i = agregar(ops, { produtos: ['LCA', 'LCI'], segmentos: ['Varejo'] }, de, ate);
        const v = agregar(ops, { segmentos: ['Varejo'] }, de, ate);
        return `Isentos somam ${U.pct(i.receita / v.receita, 0, false)} da receita do Varejo`;
      }
      case 'cdb2AltaRenda': {
        const c = agregar(ops, { produtos: ['CDB'], prazos: [2], segmentos: ['Alta Renda'] }, de, ate);
        return `CDB de 2 anos movimentou ${U.brlCompacto(c.volume)} em Alta Renda no semestre`;
      }
      case 'vencimentosAltaRenda': {
        const v = D.resgates.filter((r) => r.data >= de && r.segmento === 'Alta Renda' && r.tipo === 'Vencimento');
        return `${U.brlCompacto(U.soma(v, (r) => r.valor))} venceram na Alta Renda no semestre`;
      }
      case 'resgatesJaneiro': {
        const M = A.metricas;
        const jan = M.resgatesMes(null, '2026-01');
        const media = U.media(['2026-03', '2026-04', '2026-05', '2026-06', '2026-08', '2026-09'], (ym) => M.resgatesMes(null, ym));
        return `Resgates de janeiro ficaram ${U.pct(jan / media - 1, 0)} em relação a um mês típico`;
      }
      default:
        return null;
    }
  }

  /* registro declarativo dos analisadores usados no Check; novos métodos entram aqui */
  const ANALISADORES = [
    { id: 'did', nome: 'Diferenças-em-diferenças', rodar: did },
    { id: 'placebo', nome: 'Teste placebo de pré-tendência', rodar: preTendencia },
    { id: 'poder', nome: 'Efeito mínimo detectável', rodar: poder },
    { id: 'decomposicao', nome: 'Decomposição volume, mix e spread', rodar: decompor },
  ];

  A.impacto = {
    casa, intersecta, escopoVazio, descreverEscopo, agregar, janelas, ultimaSemanaCompleta,
    did, scorecard, guardrails, poder, preTendencia, saude, sugerirControle, decompor, gate, conflitos, evidencia,
    formatarEfeito, formatarIncremental, fmtMde, ANALISADORES,
    limparCache: () => cache.clear(),
  };
})(window.Alavanca);
