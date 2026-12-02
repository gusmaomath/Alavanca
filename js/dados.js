/* Alavanca — base de fluxo fictícia e catálogo inicial
 *
 * Gera ~13 meses de boletas de renda fixa com um gerador determinístico (mesma semente = mesmos dados).
 * Algumas iniciativas do catálogo têm um "efeito plantado" nos dados, para que o motor de impacto
 * tenha algo real a medir. Nada aqui representa dados de nenhuma instituição.
 */
(function (A) {
  'use strict';
  const U = A.util;

  const INICIO = '2025-11-03';
  const DATA_BASE = '2026-11-30';

  const FERIADOS = new Set([
    '2025-11-20', '2025-12-25', '2026-01-01', '2026-02-16', '2026-02-17', '2026-04-03',
    '2026-04-21', '2026-05-01', '2026-06-04', '2026-09-07', '2026-10-12', '2026-11-02', '2026-11-20',
  ]);

  /* spread = receita da casa em bps sobre o volume distribuído */
  const PRODUTOS = {
    CDB: { nome: 'CDB', spread: 40, prazos: [1, 2, 3], pesosPrazo: [0.35, 0.4, 0.25], indexador: 'CDI' },
    LCA: { nome: 'LCA', spread: 60, prazos: [1, 2], pesosPrazo: [0.6, 0.4], indexador: 'CDI' },
    LCI: { nome: 'LCI', spread: 55, prazos: [1, 2], pesosPrazo: [0.6, 0.4], indexador: 'CDI' },
    CRA: { nome: 'CRA', spread: 150, prazos: [3, 5], pesosPrazo: [0.55, 0.45], indexador: 'IPCA' },
    CRI: { nome: 'CRI', spread: 140, prazos: [3, 5], pesosPrazo: [0.55, 0.45], indexador: 'IPCA' },
    DEB: { nome: 'Debênture incentivada', spread: 180, prazos: [5, 7], pesosPrazo: [0.6, 0.4], indexador: 'IPCA' },
    TPF: { nome: 'Título público', spread: 15, prazos: [1, 3, 5], pesosPrazo: [0.4, 0.3, 0.3], indexador: 'Selic/IPCA' },
  };

  const SEGMENTOS = {
    Varejo: { ops: 90, ticket: 25000, canais: { App: 0.6, Assessor: 0.4 },
      mix: { CDB: 0.4, LCA: 0.18, LCI: 0.15, TPF: 0.2, CRA: 0.04, CRI: 0.03 } },
    'Alta Renda': { ops: 60, ticket: 200000, canais: { App: 0.3, Assessor: 0.7 },
      mix: { CDB: 0.3, LCA: 0.18, LCI: 0.14, CRA: 0.12, CRI: 0.08, DEB: 0.08, TPF: 0.1 } },
    Private: { ops: 14, ticket: 1200000, canais: { Assessor: 0.6, Mesa: 0.4 },
      mix: { CDB: 0.14, LCA: 0.12, LCI: 0.1, CRA: 0.15, CRI: 0.12, DEB: 0.27, TPF: 0.1 } },
    Institucional: { ops: 3, ticket: 6000000, canais: { Mesa: 1 },
      mix: { CDB: 0.3, TPF: 0.5, DEB: 0.2 } },
  };

  const CANAIS = ['App', 'Assessor', 'Mesa'];
  const PRAZOS = [1, 2, 3, 5, 7];

  const ALAVANCAS = {
    spread: 'Flexibilização de spread',
    campanha: 'Campanha de marketing',
    meta: 'Meta comercial',
    oferta: 'Produto ou oferta',
    precificacao: 'Precificação',
    outro: 'Outra',
  };

  const KPIS = {
    receita: 'Receita',
    volume: 'Volume',
    roa: 'ROA (receita / volume)',
    clientes: 'Clientes ativos',
  };

  /* ---------- catálogo inicial de iniciativas ---------- */
  const INICIATIVAS = [
    {
      id: 'INI-01',
      titulo: 'Spread −10 bps no CDB de 2 anos para Alta Renda',
      etapa: 'act',
      alavanca: 'spread',
      kpi: 'receita',
      origem: 'O2',
      responsavel: 'Ana Ribeiro',
      hipotese: 'Se reduzirmos o spread do CDB de 2 anos em 10 bps para clientes Alta Renda, o volume sobe o bastante para compensar a margem menor e a receita do produto cresce pelo menos 5%.',
      escopo: { produtos: ['CDB'], prazos: [2], segmentos: ['Alta Renda'], canais: [] },
      controle: { produtos: ['CDB'], prazos: [2], segmentos: ['Varejo'], canais: [] },
      inicio: '2026-03-02',
      fim: '2026-04-30',
      efeitoMinimo: 0.05,
      efeitoPlantado: { volume: 0.65, spreadBps: -10 },
      execucao: [
        { data: '2026-02-26', texto: 'Tabela de taxas revisada e aprovada pelo comitê de produtos.' },
        { data: '2026-03-02', texto: 'Nova taxa publicada para Alta Renda no app e na planilha dos assessores.' },
        { data: '2026-03-16', texto: 'Assessores reforçaram a nova taxa nas carteiras com vencimentos no trimestre.' },
        { data: '2026-04-30', texto: 'Janela de teste encerrada. Taxa mantida até a decisão do Act.' },
      ],
      decisao: { tipo: 'escalar', data: '2026-05-12', texto: 'Efeito acima do mínimo, com intervalo de confiança positivo. Taxa mantida para Alta Renda e teste estendido ao prazo de 3 anos.' },
    },
    {
      id: 'INI-02',
      titulo: 'Campanha de LCA isenta no app para o Varejo',
      etapa: 'check',
      alavanca: 'campanha',
      kpi: 'receita',
      origem: 'O1',
      responsavel: 'Bruno Tavares',
      hipotese: 'Uma campanha no app destacando a isenção de IR da LCA aumenta a receita de LCA do Varejo no app em pelo menos 10% durante a campanha.',
      escopo: { produtos: ['LCA'], prazos: [], segmentos: ['Varejo'], canais: ['App'] },
      controle: { produtos: ['LCA'], prazos: [], segmentos: ['Varejo'], canais: ['Assessor'] },
      inicio: '2026-09-01',
      fim: '2026-10-31',
      efeitoMinimo: 0.1,
      efeitoPlantado: { volume: 0.35, spreadBps: 0 },
      canibalizacaoPlantada: { escopo: { produtos: ['CDB'], prazos: [], segmentos: ['Varejo'], canais: ['App'] }, fracao: 0.14 },
      execucao: [
        { data: '2026-08-25', texto: 'Peças aprovadas por marketing e compliance.' },
        { data: '2026-09-01', texto: 'Banner na home do app e push para a base Varejo com saldo em conta.' },
        { data: '2026-09-22', texto: 'Segunda onda de push, segmentada por quem tinha CDB vencendo.' },
        { data: '2026-10-31', texto: 'Campanha encerrada.' },
      ],
    },
    {
      id: 'INI-03',
      titulo: 'Meta de giro em debêntures incentivadas no Private',
      etapa: 'do',
      alavanca: 'meta',
      kpi: 'receita',
      origem: 'F1',
      responsavel: 'Carla Mendes',
      hipotese: 'Uma meta mensal de giro em debêntures incentivadas para os assessores Private aumenta a receita do produto em pelo menos 8% sem reduzir o ROA.',
      escopo: { produtos: ['DEB'], prazos: [], segmentos: ['Private'], canais: ['Assessor'] },
      controle: { produtos: ['DEB', 'CRA', 'CRI'], prazos: [], segmentos: ['Private'], canais: ['Mesa'] },
      inicio: '2026-11-03',
      fim: '2026-12-18',
      efeitoMinimo: 0.08,
      efeitoPlantado: { volume: 0.15, spreadBps: 0 },
      execucao: [
        { data: '2026-10-28', texto: 'Meta individual definida por assessor, proporcional à carteira.' },
        { data: '2026-11-03', texto: 'Meta ativa. Ranking semanal publicado no canal do time.' },
      ],
    },
    {
      id: 'INI-04',
      titulo: 'CRA no topo da agenda dos assessores de Alta Renda',
      etapa: 'act',
      alavanca: 'meta',
      kpi: 'receita',
      origem: 'F2',
      responsavel: 'Diego Lima',
      hipotese: 'Colocar CRA como primeiro item da pauta semanal dos assessores de Alta Renda aumenta a receita de CRA nesse segmento em pelo menos 10%.',
      escopo: { produtos: ['CRA'], prazos: [], segmentos: ['Alta Renda'], canais: ['Assessor'] },
      controle: { produtos: ['CRA'], prazos: [], segmentos: ['Alta Renda'], canais: ['App'] },
      inicio: '2026-06-01',
      fim: '2026-07-31',
      efeitoMinimo: 0.1,
      efeitoPlantado: null,
      execucao: [
        { data: '2026-06-01', texto: 'CRA passou a abrir a pauta semanal. Material de apoio enviado.' },
        { data: '2026-07-31', texto: 'Janela de teste encerrada.' },
      ],
      decisao: { tipo: 'encerrar', data: '2026-08-07', texto: 'Sem efeito distinguível do controle. A pauta não muda o comportamento sem um gatilho de oferta. Encerrada e registrada como aprendizado.' },
    },
    {
      id: 'INI-05',
      titulo: 'Pacote Tesouro + CDB para clientes institucionais',
      etapa: 'plan',
      alavanca: 'oferta',
      kpi: 'volume',
      origem: 'W2',
      responsavel: 'Ana Ribeiro',
      hipotese: 'Oferecer Tesouro e CDB em um pacote único para institucionais aumenta o volume distribuído.',
      escopo: { produtos: ['TPF', 'CDB'], prazos: [], segmentos: ['Institucional'], canais: ['Mesa'] },
      controle: null,
      inicio: '2027-01-11',
      fim: '2027-03-31',
      efeitoMinimo: null,
      efeitoPlantado: null,
      execucao: [],
    },
    {
      id: 'INI-06',
      titulo: 'Reprecificação da LCI de 1 ano no Varejo (+5 bps)',
      etapa: 'plan',
      alavanca: 'precificacao',
      kpi: 'receita',
      origem: 'T1',
      responsavel: 'Bruno Tavares',
      hipotese: 'Aumentar o spread da LCI de 1 ano em 5 bps no Varejo eleva a receita do produto em pelo menos 4%, com queda de volume menor que 8%.',
      escopo: { produtos: ['LCI'], prazos: [1], segmentos: ['Varejo'], canais: [] },
      controle: { produtos: ['LCI'], prazos: [1], segmentos: ['Alta Renda'], canais: [] },
      inicio: '2027-01-11',
      fim: '2027-02-26',
      efeitoMinimo: 0.04,
      efeitoPlantado: null,
      execucao: [],
    },
  ];

  /* ---------- SWOT (evidências calculadas sobre a base) ---------- */
  const SWOT = [
    { id: 'F1', quadrante: 'forcas', texto: 'Debênture incentivada no Private tem o maior ROA da mesa.', evidencia: 'roaDebPrivate' },
    { id: 'F2', quadrante: 'forcas', texto: 'Alta Renda é atendida principalmente por assessores.', evidencia: 'assessorAltaRenda' },
    { id: 'W1', quadrante: 'fraquezas', texto: 'LCA tem pouca participação no fluxo do Varejo.', evidencia: 'lcaVarejo' },
    { id: 'W2', quadrante: 'fraquezas', texto: 'A receita depende muito do Private.', evidencia: 'pesoPrivate' },
    { id: 'O1', quadrante: 'oportunidades', texto: 'Demanda por isentos com juros altos.', evidencia: 'isentosVarejo' },
    { id: 'O2', quadrante: 'oportunidades', texto: 'Alta Renda compara taxa de CDB entre plataformas.', evidencia: 'cdb2AltaRenda' },
    { id: 'T1', quadrante: 'ameacas', texto: 'Concorrentes pagando taxas maiores em renda fixa bancária curta.', evidencia: null },
    { id: 'T2', quadrante: 'ameacas', texto: 'Mudanças nas regras de isentos podem reduzir o apelo de LCA e LCI.', evidencia: null },
  ];
  /* F = forças, W = fraquezas (weaknesses), O = oportunidades, T = ameaças (threats) */

  /* ---------- gerador determinístico ---------- */
  function mulberry32(seed) {
    let a = seed;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function gerar(iniciativas) {
    const rnd = mulberry32(20261202);
    const normal = () => {
      let u = 0, v = 0;
      while (u === 0) u = rnd();
      while (v === 0) v = rnd();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    };
    const poisson = (l) => {
      const L = Math.exp(-l);
      let k = 0, p = 1;
      do { k++; p *= rnd(); } while (p > L);
      return k - 1;
    };
    const escolher = (pesos) => {
      const ent = Object.entries(pesos);
      const tot = U.soma(ent, (e) => e[1]);
      let r = rnd() * tot;
      for (const [k, w] of ent) { r -= w; if (r <= 0) return k; }
      return ent[ent.length - 1][0];
    };
    const escolherLista = (lista, pesos) => {
      let r = rnd();
      for (let i = 0; i < lista.length; i++) { r -= pesos[i]; if (r <= 0) return lista[i]; }
      return lista[lista.length - 1];
    };

    const casa = A.impacto.casa;
    const comEfeito = iniciativas.filter((i) => i.efeitoPlantado || i.canibalizacaoPlantada);

    /* dias úteis e fator de mercado (passeio aleatório com reversão à média) */
    const dias = [];
    for (let d = INICIO; d <= DATA_BASE; d = U.addDias(d, 1)) {
      const ds = U.diaSemana(d);
      if (ds !== 0 && ds !== 6 && !FERIADOS.has(d)) dias.push(d);
    }
    const ultimosDoMes = new Set();
    U.agrupar(dias, U.mes).forEach((lista) => lista.slice(-3).forEach((d) => ultimosDoMes.add(d)));

    const ops = [];
    let rw = 0, seq = 0;

    const novaOp = (data, segmento, canal, produto, prazo) => {
      const seg = SEGMENTOS[segmento], p = PRODUTOS[produto];
      const volume = Math.max(1000, Math.round((seg.ticket * Math.exp(0.45 * normal() - 0.101)) / 1000) * 1000);
      const spread = Math.max(3, Math.round(p.spread + normal() * p.spread * 0.12));
      return { id: 0, data, segmento, canal, produto, prazo, indexador: p.indexador, volume, spread, receita: 0 };
    };

    for (const data of dias) {
      rw = rw * 0.97 + normal() * 0.025;
      let fator = Math.exp(rw);
      if (ultimosDoMes.has(data)) fator *= 1.2;
      if (data >= '2025-12-15' && data <= '2026-01-09') fator *= 0.8;
      if (data.slice(5, 7) === '07') fator *= 0.92;

      for (const [segmento, seg] of Object.entries(SEGMENTOS)) {
        const n = poisson(seg.ops * fator);
        for (let k = 0; k < n; k++) {
          const canal = escolher(seg.canais);
          const produto = escolher(seg.mix);
          const p = PRODUTOS[produto];
          const prazo = escolherLista(p.prazos, p.pesosPrazo);
          const base = novaOp(data, segmento, canal, produto, prazo);

          let descartar = false;
          const lote = [base];
          for (const ini of comEfeito) {
            if (data < ini.inicio || data > ini.fim) continue;
            const can = ini.canibalizacaoPlantada;
            if (can && casa(base, can.escopo) && rnd() < can.fracao) descartar = true;
            const ef = ini.efeitoPlantado;
            if (ef && ef.volume > 0 && casa(base, ini.escopo)) {
              let extra = Math.floor(ef.volume) + (rnd() < ef.volume % 1 ? 1 : 0);
              while (extra-- > 0) lote.push(novaOp(data, segmento, canal, produto, prazo));
            }
          }
          if (descartar) lote.shift();

          for (const op of lote) {
            for (const ini of comEfeito) {
              const ef = ini.efeitoPlantado;
              if (ef && ef.spreadBps && data >= ini.inicio && data <= ini.fim && casa(op, ini.escopo)) {
                op.spread = Math.max(3, op.spread + ef.spreadBps);
              }
            }
            op.receita = Math.round((op.volume * op.spread) / 10000);
            op.id = ++seq;
            ops.push(op);
          }
        }
      }
    }
    return ops;
  }

  function taxaCliente(op) {
    const p = PRODUTOS[op.produto];
    if (op.produto === 'TPF') return op.prazo === 1 ? 'Selic + 0,06%' : `IPCA + ${U.num(7.1 + op.prazo * 0.05, 2)}%`;
    if (p.indexador === 'CDI') return `${U.num(104 + op.prazo * 3 - (op.spread - p.spread) / 4, 1)}% CDI`;
    return `IPCA + ${U.num(7.6 + op.prazo * 0.08 - (op.spread - p.spread) / 100, 2)}%`;
  }

  /* metas mensais: média dos três primeiros meses completos com 6% de crescimento, arredondada */
  function metasMensais(ops) {
    const porMes = U.agrupar(ops, (o) => U.mes(o.data));
    const base = ['2025-11', '2025-12', '2026-01'].map((m) => U.soma(porMes.get(m) || [], (o) => o.receita));
    const meta = Math.round((U.media(base) * 1.06) / 50000) * 50000;
    const metas = {};
    for (let m = 1; m <= 12; m++) {
      const ym = `2026-${String(m).padStart(2, '0')}`;
      const sazonal = m === 1 ? 0.85 : m === 7 ? 0.93 : m === 12 ? 0.9 : 1;
      metas[ym] = Math.round((meta * sazonal) / 50000) * 50000;
    }
    return metas;
  }

  A.dados = {
    INICIO, DATA_BASE, PRODUTOS, SEGMENTOS, CANAIS, PRAZOS, ALAVANCAS, KPIS,
    iniciativasBase: INICIATIVAS,
    swot: SWOT,
    taxaCliente,
    carregar() {
      if (this.ops) return this;
      this.ops = gerar(INICIATIVAS);
      this.metas = metasMensais(this.ops);
      return this;
    },
  };
})(window.Alavanca);
