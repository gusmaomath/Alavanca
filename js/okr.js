/* Alavanca — OKRs
 *
 * Objetivo: o que a mesa quer no trimestre, em palavras.
 * Resultado-chave (KR): uma métrica do registro, num recorte, com alvo.
 *   acumular  soma no trimestre (receita, volume, captação): progresso = realizado / alvo
 *   elevar    leva um nível de um ponto a outro (ROA, custódia, clientes): progresso = (atual − inicial) / (alvo − inicial)
 * O ritmo esperado é a fração do trimestre já decorrida até a data-base.
 * Iniciativas se ligam a KRs; a contribuição medida delas sai do motor de impacto.
 */
(function (A) {
  'use strict';
  const U = A.util;

  const TRIMESTRES = {
    '2026-T3': { nome: '3º trimestre de 2026', meses: ['2026-07', '2026-08', '2026-09'], de: '2026-07-01', ate: '2026-09-30', anterior: ['2026-04', '2026-05', '2026-06'] },
    '2026-T4': { nome: '4º trimestre de 2026', meses: ['2026-10', '2026-11', '2026-12'], de: '2026-10-01', ate: '2026-12-31', anterior: ['2026-07', '2026-08', '2026-09'] },
    '2027-T1': { nome: '1º trimestre de 2027', meses: ['2027-01', '2027-02', '2027-03'], de: '2027-01-01', ate: '2027-03-31', anterior: ['2026-10', '2026-11', '2026-12'] },
  };

  /* catálogo inicial; alvos relativos viram valores absolutos ao carregar */
  const SEMENTE = [
    {
      id: 'T3-O1', trimestre: '2026-T3', titulo: 'Rentabilizar a distribuição na Alta Renda', dono: 'Ana Ribeiro', swot: ['W2'],
      krs: [
        { id: 'T3-O1-KR1', texto: 'Elevar o ROA de CDB e LCA na Alta Renda', metrica: 'roa', modo: 'elevar', recorte: { produtos: ['CDB', 'LCA'], segmentos: ['Alta Renda'] }, alvoRel: 0.08 },
        { id: 'T3-O1-KR2', texto: 'Crescer a receita da Alta Renda no trimestre', metrica: 'receita', modo: 'acumular', recorte: { segmentos: ['Alta Renda'] }, alvoRel: 0.05 },
      ],
    },
    {
      id: 'T3-O2', trimestre: '2026-T3', titulo: 'Segurar o dinheiro que vence na Alta Renda', dono: 'Carla Mendes', swot: ['O3'],
      krs: [
        { id: 'T3-O2-KR1', texto: 'Captação líquida positiva na Alta Renda', metrica: 'captacao', modo: 'acumular', recorte: { segmentos: ['Alta Renda'] }, alvoCustodia: 0.01 },
        { id: 'T3-O2-KR2', texto: 'Aumentar os clientes ativos da Alta Renda', metrica: 'clientes', modo: 'elevar', recorte: { segmentos: ['Alta Renda'] }, alvoRel: 0.02 },
      ],
    },
    {
      id: 'T4-O1', trimestre: '2026-T4', titulo: 'Rentabilizar a mesa sem perder volume', dono: 'Ana Ribeiro', swot: ['F1', 'W2'],
      krs: [
        { id: 'T4-O1-KR1', texto: 'Elevar o ROA da mesa', metrica: 'roa', modo: 'elevar', recorte: {}, alvoRel: 0.04 },
        { id: 'T4-O1-KR2', texto: 'Crescer a receita de crédito privado no Private', metrica: 'receita', modo: 'acumular', recorte: { produtos: ['DEB', 'CRA', 'CRI'], segmentos: ['Private'] }, alvoRel: 0.08 },
        { id: 'T4-O1-KR3', texto: 'Manter o volume aplicado da mesa', metrica: 'volume', modo: 'acumular', recorte: {}, alvoRel: -0.02 },
      ],
    },
    {
      id: 'T4-O2', trimestre: '2026-T4', titulo: 'Trazer dinheiro novo para a casa', dono: 'Carla Mendes', swot: ['O3', 'T3'],
      krs: [
        { id: 'T4-O2-KR1', texto: 'Captação líquida da mesa no trimestre', metrica: 'captacao', modo: 'acumular', recorte: {}, alvoCustodia: 0.015 },
        { id: 'T4-O2-KR2', texto: 'Aumentar os clientes ativos da mesa', metrica: 'clientes', modo: 'elevar', recorte: {}, alvoRel: 0.025 },
      ],
    },
    {
      id: 'T4-O3', trimestre: '2026-T4', titulo: 'Ganhar espaço em isentos no Varejo', dono: 'Bruno Tavares', swot: ['O1', 'W1'],
      krs: [
        { id: 'T4-O3-KR1', texto: 'Crescer a receita de LCA e LCI no Varejo', metrica: 'receita', modo: 'acumular', recorte: { produtos: ['LCA', 'LCI'], segmentos: ['Varejo'] }, alvoRel: 0.1 },
        { id: 'T4-O3-KR2', texto: 'Mais clientes do Varejo com LCA ou LCI', metrica: 'clientes', modo: 'elevar', recorte: { produtos: ['LCA', 'LCI'], segmentos: ['Varejo'] }, alvoRel: 0.04 },
      ],
    },
  ];

  const recorte = (r) => ({ produtos: [], prazos: [], segmentos: [], canais: [], ...(r || {}) });
  const esc = (r) => { const x = recorte(r); return A.impacto.escopoVazio(x) ? null : x; };
  const ultimoMesComDados = () => U.mes(A.dados.DATA_BASE);

  /* valor da métrica num conjunto de meses */
  function valor(metrica, r, meses) {
    const M = A.metricas, met = M.get(metrica), e = esc(r);
    const ms = meses.filter((m) => m <= ultimoMesComDados());
    if (!ms.length) return null;
    if (met.tipo === 'estoque') return M.mensal(metrica, e, ms[ms.length - 1]);
    if (met.tipo === 'taxa') {
      const rec = U.soma(ms, (m) => M.mensal('receita', e, m)), vol = U.soma(ms, (m) => M.mensal('volume', e, m));
      return vol ? (rec / vol) * 10000 : 0;
    }
    return U.soma(ms, (m) => M.mensal(metrica, e, m));
  }

  function inicial(kr, tri) {
    const met = A.metricas.get(kr.metrica);
    if (kr.modo === 'acumular') return 0;
    if (met.tipo === 'estoque') return A.metricas.mensal(kr.metrica, esc(kr.recorte), tri.anterior[2]);
    return valor(kr.metrica, kr.recorte, tri.anterior);
  }

  function materializar(okr) {
    const tri = TRIMESTRES[okr.trimestre];
    return {
      ...okr,
      krs: okr.krs.map((kr) => {
        if (kr.alvo != null) return kr;
        let alvo;
        if (kr.alvoCustodia != null) alvo = A.metricas.mensal('custodia', esc(kr.recorte), tri.anterior[2]) * kr.alvoCustodia;
        else if (kr.modo === 'acumular') alvo = (valor(kr.metrica, kr.recorte, tri.anterior) || 0) * (1 + kr.alvoRel);
        else alvo = inicial(kr, tri) * (1 + kr.alvoRel);
        const met = A.metricas.get(kr.metrica);
        alvo = met.id === 'roa' ? Math.round(alvo * 10) / 10 : met.id === 'clientes' ? Math.round(alvo) : Math.round(alvo / 1e5) * 1e5;
        return { ...kr, alvo };
      }),
    };
  }

  function decorrido(tri) {
    const base = A.dados.DATA_BASE;
    if (base >= tri.ate) return 1;
    if (base < tri.de) return 0;
    return (U.diasEntre(tri.de, base) + 1) / (U.diasEntre(tri.de, tri.ate) + 1);
  }

  function avaliar(kr, okr) {
    const tri = TRIMESTRES[okr.trimestre];
    const e = decorrido(tri);
    const atual = e > 0 ? valor(kr.metrica, kr.recorte, tri.meses) : null;
    const ini = inicial(kr, tri);
    let progresso = null;
    if (atual != null) progresso = kr.modo === 'acumular' ? (kr.alvo ? atual / kr.alvo : 0) : (kr.alvo !== ini ? (atual - ini) / (kr.alvo - ini) : 0);
    let status = 'planejado';
    if (progresso != null) {
      if (e >= 1) status = progresso >= 1 ? 'atingido' : progresso >= 0.7 ? 'parcial' : 'nao-atingido';
      else { const r = progresso / e; status = r >= 0.95 ? 'no-ritmo' : r >= 0.75 ? 'atencao' : 'fora'; }
    }
    const iniciativas = A.estado.iniciativas().filter((i) => (i.krs || []).includes(kr.id));
    const contribuicao = contribuir(kr, tri, iniciativas);
    const ultimo = (A.estado.checkins(kr.id) || []).slice(-1)[0] || null;
    return { ...kr, atual, inicial: ini, progresso, esperado: e, status, iniciativas, contribuicao, ultimoCheckin: ultimo };
  }

  /* efeito medido das iniciativas ligadas que caiu dentro do trimestre (só métricas de fluxo e saldo) */
  function contribuir(kr, tri, iniciativas) {
    const met = A.metricas.get(kr.metrica);
    if (met.tipo !== 'fluxo' && met.tipo !== 'saldo') return null;
    let total = 0;
    const ids = [];
    for (const ini of iniciativas) {
      const r = A.impacto.did(ini, kr.metrica);
      if (r.status !== 'ok' || r.veredito !== 'positivo') continue;
      const dentro = r.pos.filter((s) => { const d = U.addDias(s, 3); return d >= tri.de && d <= tri.ate; });
      if (!dentro.length) continue;
      total += (r.incremental / r.pos.length) * dentro.length;
      ids.push(ini.id);
    }
    return { total, ids };
  }

  function lista() {
    const extras = A.estado.okrsCriados();
    return [...SEMENTE, ...extras].map(materializar);
  }

  function todosKrs() {
    return lista().flatMap((o) => o.krs.map((k) => ({ ...k, objetivo: o })));
  }

  function formatar(metrica, v) {
    if (v == null) return '—';
    return A.metricas.get(metrica).formato(v);
  }

  const STATUS = {
    'no-ritmo': { texto: 'No ritmo', classe: 'v-ganho' },
    atencao: { texto: 'Atenção', classe: 'v-alerta' },
    fora: { texto: 'Fora do ritmo', classe: 'v-perda' },
    atingido: { texto: 'Atingido', classe: 'v-ganho' },
    parcial: { texto: 'Parcialmente atingido', classe: 'v-alerta' },
    'nao-atingido': { texto: 'Não atingido', classe: 'v-perda' },
    planejado: { texto: 'Planejado', classe: 'v-neutro' },
  };

  A.okr = { TRIMESTRES, lista, todosKrs, avaliar, decorrido, formatar, STATUS, valor, esc, recorte };
})(window.Alavanca);
