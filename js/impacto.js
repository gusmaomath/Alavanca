/* Alavanca — motor de impacto
 *
 * Funções puras sobre a base de fluxo:
 *  - casa / intersecta: regras de escopo (lista vazia = todos)
 *  - semanal / agregar: séries e totais por recorte
 *  - did: diferenças-em-diferenças (razão de médias) com intervalo de 95% por bootstrap
 *  - decompor: variação da receita em efeito volume, mix e spread
 *  - gate: checklist que libera a passagem de Plan para Do
 *  - conflitos: iniciativas que disputam o mesmo recorte no mesmo período
 */
(function (A) {
  'use strict';
  const U = A.util;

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

  function casa(op, esc) {
    if (!esc) return false;
    for (const [campo, chave] of DIMENSOES) {
      const lista = esc[campo];
      if (lista && lista.length && !lista.includes(op[chave])) return false;
    }
    return true;
  }

  function escopoVazio(esc) {
    return !esc || DIMENSOES.every(([c]) => !esc[c] || !esc[c].length);
  }

  /* dois recortes se sobrepõem se, em toda dimensão, as listas se cruzam (lista vazia = todos) */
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
    return DIMENSOES.every(([c]) => {
      const la = [...(a[c] || [])].sort().join(), lb = [...(b[c] || [])].sort().join();
      return la === lb;
    });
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

  function agregar(ops, esc, de, ate) {
    let receita = 0, volume = 0, n = 0;
    for (const op of ops) {
      if (op.data < de || op.data > ate || (esc && !casa(op, esc))) continue;
      receita += op.receita; volume += op.volume; n++;
    }
    return { receita, volume, n, roa: volume ? receita / volume : 0 };
  }

  function semanal(ops, esc, de, ate) {
    const semanas = new Map();
    for (let s = U.semana(de); s <= ate; s = U.addDias(s, 7)) semanas.set(s, { semana: s, receita: 0, volume: 0, n: 0 });
    for (const op of ops) {
      if (op.data < de || op.data > ate || (esc && !casa(op, esc))) continue;
      const w = semanas.get(U.semana(op.data));
      if (!w) continue;
      w.receita += op.receita; w.volume += op.volume; w.n++;
    }
    return [...semanas.values()];
  }

  /* janelas de comparação: pós = início até min(fim, data-base); pré = até 12 semanas antes do início */
  function janelas(ini) {
    const base = A.dados.DATA_BASE;
    if (!ini.inicio || !ini.fim) return { status: 'sem-janela' };
    if (ini.inicio > base) return { status: 'futuro' };
    let posFim = ini.fim < base ? ini.fim : base;
    /* última semana com menos de 3 dias corridos fica de fora para não distorcer a média */
    if (U.diasEntre(U.semana(posFim), posFim) < 2) posFim = U.addDias(U.semana(posFim), -1);
    const semPos = Math.ceil((U.diasEntre(ini.inicio, posFim) + 1) / 7);
    if (semPos < 2) return { status: 'cedo' };
    const semDisponiveis = Math.floor(U.diasEntre(A.dados.INICIO, U.semana(ini.inicio)) / 7);
    const semPre = Math.max(4, Math.min(12, semDisponiveis));
    return {
      status: 'ok',
      parcial: ini.fim > base,
      preIni: U.addDias(U.semana(ini.inicio), -7 * semPre),
      preFim: U.addDias(U.semana(ini.inicio), -1),
      posIni: U.semana(ini.inicio),
      posFim,
      semPre,
      semPos,
    };
  }

  function did(ini, ops) {
    const j = janelas(ini);
    if (j.status !== 'ok') return j;
    if (!ini.controle || escopoVazio(ini.controle)) return { status: 'sem-controle' };

    const T = semanal(ops, ini.escopo, j.preIni, j.posFim);
    const C = semanal(ops, ini.controle, j.preIni, j.posFim);
    const pre = (s) => s.semana < j.posIni;

    const Tpre = T.filter(pre), Tpos = T.filter((s) => !pre(s));
    const Cpre = C.filter(pre), Cpos = C.filter((s) => !pre(s));
    const mT0 = U.media(Tpre, (s) => s.receita), mT1 = U.media(Tpos, (s) => s.receita);
    const mC0 = U.media(Cpre, (s) => s.receita), mC1 = U.media(Cpos, (s) => s.receita);

    /* efeito = razão das médias semanais (pós/pré) do escopo dividida pela do controle.
     * Intervalo de 95% por bootstrap pareado de semanas (gerador fixo, resultado reprodutível). */
    const razao = (a0, a1, b0, b1) => (a1 / a0) / (b1 / b0);
    const efeito = razao(mT0, mT1, mC0, mC1) - 1;
    const sorteio = semente(ini.id);
    const amostras = [];
    for (let k = 0; k < 1000; k++) {
      let t0 = 0, c0 = 0, t1 = 0, c1 = 0;
      for (let i = 0; i < Tpre.length; i++) { const x = Math.floor(sorteio() * Tpre.length); t0 += Tpre[x].receita; c0 += Cpre[x].receita; }
      for (let i = 0; i < Tpos.length; i++) { const x = Math.floor(sorteio() * Tpos.length); t1 += Tpos[x].receita; c1 += Cpos[x].receita; }
      if (t0 > 0 && c0 > 0 && c1 > 0) amostras.push(razao(t0 / Tpre.length, t1 / Tpos.length, c0 / Cpre.length, c1 / Cpos.length) - 1);
    }
    amostras.sort((x, y) => x - y);
    const ic = [amostras[Math.floor(amostras.length * 0.025)], amostras[Math.floor(amostras.length * 0.975)]];

    const receitaPos = U.soma(Tpos, (s) => s.receita);
    const incremental = receitaPos - receitaPos / (1 + efeito);

    let veredito = 'inconclusivo';
    if (ic[0] > 0) veredito = 'positivo';
    else if (ic[1] < 0) veredito = 'negativo';
    const atingiuMeta = ini.efeitoMinimo != null && veredito === 'positivo' && efeito >= ini.efeitoMinimo;

    const serie = T.map((s, i) => ({
      x: s.semana,
      tratado: mT0 ? (s.receita / mT0) * 100 : 0,
      controle: mC0 ? (C[i].receita / mC0) * 100 : 0,
      contrafactual: !pre(s) && mC0 ? mT0 * (C[i].receita / mC0) : null,
      receitaTratado: s.receita,
    }));

    return {
      status: 'ok', ...j,
      medias: { mT0, mT1, mC0, mC1 },
      variacaoTratado: mT0 ? mT1 / mT0 - 1 : 0,
      variacaoControle: mC0 ? mC1 / mC0 - 1 : 0,
      efeito, ic, incremental, receitaPos, veredito, atingiuMeta, serie,
    };
  }

  /* decomposição no perímetro ampliado (mesmos segmentos e canais, todos os produtos), em médias semanais */
  function decompor(ini, ops) {
    const j = janelas(ini);
    if (j.status !== 'ok') return j;
    const perimetro = { segmentos: ini.escopo.segmentos || [], canais: ini.escopo.canais || [] };
    const porProduto = (de, ate, semanas) => {
      const m = {};
      for (const op of ops) {
        if (op.data < de || op.data > ate || !casa(op, perimetro)) continue;
        const k = op.produto;
        m[k] = m[k] || { volume: 0, receita: 0 };
        m[k].volume += op.volume / semanas; m[k].receita += op.receita / semanas;
      }
      return m;
    };
    const p0 = porProduto(j.preIni, j.preFim, j.semPre);
    const p1 = porProduto(j.posIni, j.posFim, j.semPos);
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

  function gate(ini, todas) {
    const itens = [
      { id: 'hipotese', texto: 'Hipótese escrita no formato "se fizermos X, Y muda Z%"', ok: (ini.hipotese || '').trim().length >= 30 },
      { id: 'alavanca', texto: 'Alavanca escolhida', ok: !!ini.alavanca },
      { id: 'kpi', texto: 'KPI de sucesso escolhido', ok: !!ini.kpi },
      { id: 'escopo', texto: 'Escopo tratado definido', ok: !escopoVazio(ini.escopo) },
      { id: 'controle', texto: 'Grupo de controle definido e diferente do escopo',
        ok: !escopoVazio(ini.controle) && !igual(ini.escopo, ini.controle) },
      { id: 'janela', texto: 'Janela com início antes do fim', ok: !!ini.inicio && !!ini.fim && ini.inicio < ini.fim },
      { id: 'minimo', texto: 'Efeito mínimo que justifica a iniciativa', ok: ini.efeitoMinimo != null && ini.efeitoMinimo > 0 },
    ];
    const cf = conflitos(ini, todas || []);
    itens.push({
      id: 'conflito', texto: cf.length ? `Sem conflito de recorte (conflita com ${cf.map((c) => c.id).join(', ')})` : 'Sem conflito de recorte com outras iniciativas',
      ok: cf.length === 0,
    });
    return { itens, ok: itens.every((i) => i.ok), feitos: itens.filter((i) => i.ok).length };
  }

  /* conflito: outra iniciativa não encerrada, com janela sobreposta, cujo escopo cruza o escopo ou o controle desta */
  function conflitos(ini, todas) {
    if (!ini.inicio || !ini.fim || escopoVazio(ini.escopo)) return [];
    return todas.filter((o) => {
      if (o.id === ini.id || !o.inicio || !o.fim) return false;
      if (o.decisao?.tipo === 'encerrar' && o.decisao.data < ini.inicio) return false;
      if (o.fim < ini.inicio || o.inicio > ini.fim) return false;
      return intersecta(o.escopo, ini.escopo) || intersecta(o.escopo, ini.controle) || intersecta(ini.escopo, o.controle);
    });
  }

  /* evidências do SWOT, calculadas sobre os últimos 6 meses */
  function evidencia(chave, ops) {
    const ate = A.dados.DATA_BASE, de = U.addDias(ate, -182);
    const tot = agregar(ops, null, de, ate);
    switch (chave) {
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
      default:
        return null;
    }
  }

  /* registro declarativo dos analisadores usados no Check; novos métodos entram aqui */
  const ANALISADORES = [
    { id: 'did', nome: 'Diferenças-em-diferenças', rodar: did },
    { id: 'decomposicao', nome: 'Decomposição volume, mix e spread', rodar: decompor },
  ];

  A.impacto = {
    casa, intersecta, escopoVazio, descreverEscopo, agregar, semanal, janelas,
    did, decompor, gate, conflitos, evidencia, ANALISADORES,
  };
})(window.Alavanca);
