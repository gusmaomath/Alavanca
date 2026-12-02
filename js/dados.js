/* Alavanca — bases fictícias: fluxo (aplicações), resgates, custódia e clientes
 *
 * Gera ~13 meses de dados com um gerador determinístico (mesma semente = mesmos dados):
 *  - clientes por segmento, com canal de atendimento e posições iniciais em renda fixa;
 *  - aplicações (boletas) que somam na posição do cliente e geram receita;
 *  - resgates e vencimentos que tiram dinheiro da posição;
 *  - rendimento mensal das posições;
 *  - fotos semanais e mensais da custódia e dos clientes ativos (cliente com saldo em RF > 0).
 * Captação líquida = aplicações − resgates. Variação da custódia = captação líquida + rendimento.
 * Algumas iniciativas do catálogo têm efeito plantado para o motor de impacto ter o que medir.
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

  /* spread = receita da casa em bps sobre o volume distribuído; rend = rendimento mensal da posição */
  const PRODUTOS = {
    CDB: { nome: 'CDB', spread: 40, prazos: [1, 2, 3], pesosPrazo: [0.35, 0.4, 0.25], indexador: 'CDI', rend: 0.0115, bit: 1 },
    LCA: { nome: 'LCA', spread: 60, prazos: [1, 2], pesosPrazo: [0.6, 0.4], indexador: 'CDI', rend: 0.0102, bit: 2 },
    LCI: { nome: 'LCI', spread: 55, prazos: [1, 2], pesosPrazo: [0.6, 0.4], indexador: 'CDI', rend: 0.0101, bit: 4 },
    CRA: { nome: 'CRA', spread: 150, prazos: [3, 5], pesosPrazo: [0.55, 0.45], indexador: 'IPCA', rend: 0.0098, bit: 8 },
    CRI: { nome: 'CRI', spread: 140, prazos: [3, 5], pesosPrazo: [0.55, 0.45], indexador: 'IPCA', rend: 0.0097, bit: 16 },
    DEB: { nome: 'Debênture incentivada', spread: 180, prazos: [5, 7], pesosPrazo: [0.6, 0.4], indexador: 'IPCA', rend: 0.0099, bit: 32 },
    TPF: { nome: 'Título público', spread: 15, prazos: [1, 3, 5], pesosPrazo: [0.4, 0.3, 0.3], indexador: 'Selic/IPCA', rend: 0.0108, bit: 64 },
  };

  /* estoque = múltiplo do tíquete na posição inicial de cada produto do cliente */
  const SEGMENTOS = {
    Varejo: { ops: 180, ticket: 12500, clientes: 7000, estoque: 5, canais: { App: 0.6, Assessor: 0.4 },
      mix: { CDB: 0.4, LCA: 0.18, LCI: 0.15, TPF: 0.2, CRA: 0.04, CRI: 0.03 } },
    'Alta Renda': { ops: 120, ticket: 100000, clientes: 1800, estoque: 12, canais: { App: 0.3, Assessor: 0.7 },
      mix: { CDB: 0.3, LCA: 0.18, LCI: 0.14, CRA: 0.12, CRI: 0.08, DEB: 0.08, TPF: 0.1 } },
    Private: { ops: 14, ticket: 1200000, clientes: 260, estoque: 10, canais: { Assessor: 0.6, Mesa: 0.4 },
      mix: { CDB: 0.14, LCA: 0.12, LCI: 0.1, CRA: 0.15, CRI: 0.12, DEB: 0.27, TPF: 0.1 } },
    Institucional: { ops: 3, ticket: 6000000, clientes: 40, estoque: 14, canais: { Mesa: 1 },
      mix: { CDB: 0.3, TPF: 0.5, DEB: 0.2 } },
  };

  const CANAIS = ['App', 'Assessor', 'Mesa'];
  const PRAZOS = [1, 2, 3, 5, 7];
  const RESGATE_DIA = 0.0046; /* chance diária de uma posição ter resgate ou vencimento */

  const ALAVANCAS = {
    spread: 'Flexibilização de spread',
    campanha: 'Campanha de marketing',
    meta: 'Meta comercial',
    oferta: 'Produto ou oferta',
    precificacao: 'Precificação',
    retencao: 'Retenção e renovação',
    roa: 'ROA (margem e mix)',
    outro: 'Outra',
  };

  /* parâmetros que descrevem cada alavanca; ficam registrados na iniciativa e aparecem no Check */
  const PARAMETROS = {
    spread: [{ id: 'delta', nome: 'Variação de spread', unidade: 'bps' }],
    precificacao: [{ id: 'delta', nome: 'Variação de spread', unidade: 'bps' }],
    roa: [
      { id: 'piso', nome: 'Piso de ROA por boleta', unidade: 'bps' },
      { id: 'alvo', nome: 'ROA alvo do recorte', unidade: 'bps' },
    ],
    campanha: [{ id: 'custo', nome: 'Custo da campanha', unidade: 'R$' }],
    meta: [{ id: 'meta', nome: 'Meta por assessor no mês', unidade: 'R$' }],
    retencao: [{ id: 'cobertura', nome: 'Vencimentos contatados', unidade: '%' }],
    oferta: [],
    outro: [],
  };

  /* ---------- catálogo inicial de iniciativas ---------- */
  const INICIATIVAS = [
    {
      id: 'INI-01',
      titulo: 'Spread −10 bps no CDB de 2 anos para Alta Renda',
      etapa: 'act', alavanca: 'spread', kpi: 'receita', origem: 'O2', responsavel: 'Ana Ribeiro',
      hipotese: 'Se reduzirmos o spread do CDB de 2 anos em 10 bps para clientes Alta Renda, o volume sobe o bastante para compensar a margem menor e a receita do produto cresce pelo menos 5%.',
      escopo: { produtos: ['CDB'], prazos: [2], segmentos: ['Alta Renda'], canais: [] },
      controle: { produtos: ['CDB'], prazos: [2], segmentos: ['Varejo'], canais: [] },
      inicio: '2026-03-02', fim: '2026-04-30', efeitoMinimo: 0.05,
      parametros: { delta: -10 }, krs: [],
      guardrails: [{ metrica: 'roa', queda: 0.3 }, { metrica: 'clientes', queda: 0.03 }],
      efeitoPlantado: { volume: 0.7, spreadBps: -10 },
      execucao: [
        { data: '2026-02-26', texto: 'Tabela de taxas revisada e aprovada pelo comitê de produtos.' },
        { data: '2026-03-02', texto: 'Nova taxa publicada para Alta Renda no app e na planilha dos assessores.' },
        { data: '2026-03-16', texto: 'Assessores reforçaram a nova taxa nas carteiras com vencimentos no trimestre.' },
        { data: '2026-04-30', texto: 'Janela de teste encerrada. Taxa mantida até a decisão do Act.' },
      ],
      decisao: { tipo: 'escalar', data: '2026-05-12', texto: 'Efeito acima do mínimo, com intervalo de confiança positivo. A queda de ROA ficou dentro do limite. Taxa mantida para Alta Renda e teste estendido ao prazo de 3 anos.' },
    },
    {
      id: 'INI-02',
      titulo: 'Campanha de LCA isenta no app para o Varejo',
      etapa: 'check', alavanca: 'campanha', kpi: 'receita', origem: 'O1', responsavel: 'Bruno Tavares',
      hipotese: 'Uma campanha no app destacando a isenção de IR da LCA aumenta a receita de LCA do Varejo no app em pelo menos 10% durante a campanha.',
      escopo: { produtos: ['LCA'], prazos: [], segmentos: ['Varejo'], canais: ['App'] },
      controle: { produtos: ['LCA'], prazos: [], segmentos: ['Varejo'], canais: ['Assessor'] },
      inicio: '2026-09-01', fim: '2026-10-31', efeitoMinimo: 0.1,
      parametros: { custo: 180000 }, krs: ['T4-O3-KR1'],
      guardrails: [{ metrica: 'roa', queda: 0.1 }, { metrica: 'captacao', queda: 0 }],
      efeitoPlantado: { volume: 0.45, spreadBps: 0 },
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
      titulo: 'Meta de giro em crédito privado no Private',
      etapa: 'do', alavanca: 'meta', kpi: 'receita', origem: 'F1', responsavel: 'Carla Mendes',
      hipotese: 'Uma meta mensal de giro em crédito privado (debêntures, CRA e CRI) para os assessores Private aumenta a receita desses produtos em pelo menos 8% sem reduzir o ROA.',
      escopo: { produtos: ['DEB', 'CRA', 'CRI'], prazos: [], segmentos: ['Private'], canais: ['Assessor'] },
      controle: { produtos: ['DEB', 'CRA', 'CRI'], prazos: [], segmentos: ['Private'], canais: ['Mesa'] },
      inicio: '2026-11-03', fim: '2026-12-18', efeitoMinimo: 0.08,
      parametros: { meta: 3000000 }, krs: ['T4-O1-KR1', 'T4-O1-KR2'],
      guardrails: [{ metrica: 'roa', queda: 0.1 }],
      efeitoPlantado: { volume: 0.15, spreadBps: 0 },
      execucao: [
        { data: '2026-10-28', texto: 'Meta individual definida por assessor, proporcional à carteira.' },
        { data: '2026-11-03', texto: 'Meta ativa. Ranking semanal publicado no canal do time.' },
      ],
    },
    {
      id: 'INI-04',
      titulo: 'CRA no topo da agenda dos assessores de Alta Renda',
      etapa: 'act', alavanca: 'meta', kpi: 'receita', origem: 'F2', responsavel: 'Diego Lima',
      hipotese: 'Colocar CRA como primeiro item da pauta semanal dos assessores de Alta Renda aumenta a receita de CRA nesse segmento em pelo menos 10%.',
      escopo: { produtos: ['CRA'], prazos: [], segmentos: ['Alta Renda'], canais: ['Assessor'] },
      controle: { produtos: ['CRA'], prazos: [], segmentos: ['Alta Renda'], canais: ['App'] },
      inicio: '2026-06-01', fim: '2026-07-31', efeitoMinimo: 0.1,
      parametros: {}, krs: ['T3-O1-KR2'],
      guardrails: [],
      efeitoPlantado: null,
      execucao: [
        { data: '2026-06-01', texto: 'CRA passou a abrir a pauta semanal. Material de apoio enviado.' },
        { data: '2026-07-31', texto: 'Janela de teste encerrada.' },
      ],
      decisao: { tipo: 'encerrar', data: '2026-08-07', texto: 'Sem efeito distinguível do controle. A pauta não muda o comportamento sem um gatilho de oferta. Encerrada e registrada como aprendizado.' },
    },
    {
      id: 'INI-08',
      titulo: 'Piso de ROA de 45 bps em CDB e LCA na Alta Renda via assessor',
      etapa: 'act', alavanca: 'roa', kpi: 'roa', origem: 'W2', responsavel: 'Ana Ribeiro',
      hipotese: 'Se os assessores de Alta Renda não puderem fechar CDB e LCA abaixo de 45 bps de ROA, o ROA desses produtos sobe pelo menos 8% e o volume cai menos de 15%.',
      escopo: { produtos: ['CDB', 'LCA'], prazos: [], segmentos: ['Alta Renda'], canais: ['Assessor'] },
      controle: { produtos: ['CDB', 'LCA'], prazos: [], segmentos: ['Alta Renda'], canais: ['App'] },
      inicio: '2026-06-01', fim: '2026-07-31', efeitoMinimo: 0.08,
      parametros: { piso: 45, alvo: 52 }, krs: ['T3-O1-KR1'],
      guardrails: [{ metrica: 'volume', queda: 0.15 }, { metrica: 'receita', queda: 0.05 }],
      efeitoPlantado: { volume: -0.06, spreadPiso: 45 },
      execucao: [
        { data: '2026-05-27', texto: 'Piso de 45 bps aprovado pelo comitê e configurado na boleta dos assessores.' },
        { data: '2026-06-01', texto: 'Piso ativo para CDB e LCA de Alta Renda fechados por assessor.' },
        { data: '2026-07-31', texto: 'Janela encerrada.' },
      ],
      decisao: { tipo: 'escalar', data: '2026-08-10', texto: 'ROA subiu acima do mínimo com perda de volume dentro do limite. Piso mantido e estendido ao Private.' },
    },
    {
      id: 'INI-07',
      titulo: 'Renovação ativa de vencimentos na Alta Renda',
      etapa: 'check', alavanca: 'retencao', kpi: 'captacao', origem: 'O3', responsavel: 'Carla Mendes',
      hipotese: 'Se os assessores de Alta Renda ligarem para cada cliente 15 dias antes do vencimento com uma proposta de renovação, menos dinheiro sai da casa e a captação líquida melhora em pelo menos 8% da custódia do recorte na janela.',
      escopo: { produtos: [], prazos: [], segmentos: ['Alta Renda'], canais: ['Assessor'] },
      controle: { produtos: [], prazos: [], segmentos: ['Alta Renda'], canais: ['App'] },
      inicio: '2026-08-03', fim: '2026-10-23', efeitoMinimo: 0.08,
      parametros: { cobertura: 85 }, krs: ['T3-O2-KR1', 'T4-O2-KR1'],
      guardrails: [{ metrica: 'receita', queda: 0.1 }, { metrica: 'roa', queda: 0.1 }],
      efeitoPlantado: null,
      efeitoResgate: 0.55,
      execucao: [
        { data: '2026-07-29', texto: 'Lista semanal de vencimentos da Alta Renda enviada aos assessores.' },
        { data: '2026-08-03', texto: 'Início das ligações de renovação com proposta de taxa pronta.' },
        { data: '2026-10-23', texto: 'Janela encerrada. Ligações seguem como rotina até a decisão.' },
      ],
    },
    {
      id: 'INI-05',
      titulo: 'Pacote Tesouro + CDB para clientes institucionais',
      etapa: 'plan', alavanca: 'oferta', kpi: 'volume', origem: 'W2', responsavel: 'Ana Ribeiro',
      hipotese: 'Oferecer Tesouro e CDB em um pacote único para institucionais aumenta o volume distribuído.',
      escopo: { produtos: ['TPF', 'CDB'], prazos: [], segmentos: ['Institucional'], canais: ['Mesa'] },
      controle: null,
      inicio: '2027-01-11', fim: '2027-03-31', efeitoMinimo: null,
      parametros: {}, krs: [],
      guardrails: [],
      efeitoPlantado: null,
      execucao: [],
    },
    {
      id: 'INI-06',
      titulo: 'Reprecificação da LCI de 1 ano no Varejo (+5 bps)',
      etapa: 'plan', alavanca: 'precificacao', kpi: 'receita', origem: 'T1', responsavel: 'Bruno Tavares',
      hipotese: 'Aumentar o spread da LCI de 1 ano em 5 bps no Varejo eleva a receita do produto em pelo menos 8%, com queda de volume menor que 8%.',
      escopo: { produtos: ['LCI'], prazos: [1], segmentos: ['Varejo'], canais: [] },
      controle: { produtos: ['LCI'], prazos: [1], segmentos: ['Alta Renda'], canais: [] },
      inicio: '2027-01-11', fim: '2027-03-19', efeitoMinimo: 0.08,
      parametros: { delta: 5 }, krs: [],
      guardrails: [{ metrica: 'volume', queda: 0.08 }, { metrica: 'clientes', queda: 0.02 }],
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
    { id: 'O3', quadrante: 'oportunidades', texto: 'Vencimentos da Alta Renda podem ser renovados dentro da casa.', evidencia: 'vencimentosAltaRenda' },
    { id: 'T1', quadrante: 'ameacas', texto: 'Concorrentes pagando taxas maiores em renda fixa bancária curta.', evidencia: null },
    { id: 'T2', quadrante: 'ameacas', texto: 'Mudanças nas regras de isentos podem reduzir o apelo de LCA e LCI.', evidencia: null },
    { id: 'T3', quadrante: 'ameacas', texto: 'Resgates sobem no começo do ano, com IPVA, IPTU e material escolar.', evidencia: 'resgatesJaneiro' },
  ];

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
    const comResgate = iniciativas.filter((i) => i.efeitoResgate);

    /* dias úteis */
    const dias = [];
    for (let d = INICIO; d <= DATA_BASE; d = U.addDias(d, 1)) {
      const ds = U.diaSemana(d);
      if (ds !== 0 && ds !== 6 && !FERIADOS.has(d)) dias.push(d);
    }
    const porMes = U.agrupar(dias, U.mes);
    const ultimosDoMes = new Set();
    const fimDoMes = new Set();
    porMes.forEach((lista) => { lista.slice(-3).forEach((d) => ultimosDoMes.add(d)); fimDoMes.add(lista[lista.length - 1]); });
    const fimDaSemana = new Set();
    dias.forEach((d, i) => { if (i === dias.length - 1 || U.semana(dias[i + 1]) !== U.semana(d)) fimDaSemana.add(d); });

    /* clientes */
    const clientes = [];
    const sorteioCliente = {};
    let nc = 0;
    for (const [segmento, seg] of Object.entries(SEGMENTOS)) {
      const lista = [];
      for (let i = 0; i < seg.clientes; i++) {
        const novo = rnd() < 0.15;
        const c = {
          id: `C${String(++nc).padStart(5, '0')}`,
          segmento,
          canal: escolher(seg.canais),
          entrada: novo ? dias[Math.floor(rnd() * dias.length)] : INICIO,
          pos: {},
        };
        if (!novo && rnd() > 0.1) {
          const k = 1 + (rnd() < 0.5 ? 1 : 0) + (rnd() < 0.25 ? 1 : 0);
          for (let j = 0; j < k; j++) {
            const p = escolher(seg.mix);
            c.pos[p] = (c.pos[p] || 0) + Math.round(seg.ticket * seg.estoque * Math.exp(0.6 * normal() - 0.18));
          }
        }
        clientes.push(c);
        lista.push({ c, peso: Math.exp(0.9 * normal()) });
      }
      let acum = 0;
      sorteioCliente[segmento] = { lista: lista.map((x) => x.c), acum: lista.map((x) => (acum += x.peso)), total: acum };
    }
    for (const c of clientes) {
      const r = comResgate.filter((ini) => casa({ segmento: c.segmento, canal: c.canal }, ini.escopo));
      if (r.length) c.retencao = r;
    }
    const sortear = (segmento, data) => {
      const s = sorteioCliente[segmento];
      for (let t = 0; t < 6; t++) {
        const r = rnd() * s.total;
        let lo = 0, hi = s.acum.length - 1;
        while (lo < hi) { const m = (lo + hi) >> 1; if (s.acum[m] < r) lo = m + 1; else hi = m; }
        const c = s.lista[lo];
        if (c.entrada <= data) return c;
      }
      return s.lista.find((c) => c.entrada <= data);
    };

    /* estruturas de saída */
    const ops = [], resgates = [];
    const cuboFluxo = new Map();   /* semana → Map('produto|prazo|segmento|canal' → {receita, volume, n}) */
    const cuboResgate = new Map(); /* semana → Map('produto|segmento|canal' → valor) */
    const mesFluxo = new Map(), mesResgate = new Map(), mesRendimento = new Map();
    const fotosSemana = new Map(), fotosMes = new Map();
    const somar = (mapa, chaveTempo, chave, campos) => {
      if (!mapa.has(chaveTempo)) mapa.set(chaveTempo, new Map());
      const m = mapa.get(chaveTempo);
      if (!m.has(chave)) m.set(chave, typeof campos === 'number' ? 0 : { receita: 0, volume: 0, n: 0 });
      if (typeof campos === 'number') m.set(chave, m.get(chave) + campos);
      else { const o = m.get(chave); o.receita += campos.receita; o.volume += campos.volume; o.n += 1; }
    };

    const foto = (data) => {
      const cust = new Map(), cli = new Map();
      for (const c of clientes) {
        if (c.entrada > data) continue;
        let mask = 0;
        for (const p in c.pos) {
          const v = c.pos[p];
          if (v <= 0) continue;
          mask |= PRODUTOS[p].bit;
          const k = `${c.segmento}|${c.canal}|${p}`;
          cust.set(k, (cust.get(k) || 0) + v);
        }
        if (mask) {
          const k = `${c.segmento}|${c.canal}`;
          if (!cli.has(k)) cli.set(k, new Map());
          const mm = cli.get(k);
          mm.set(mask, (mm.get(mask) || 0) + 1);
        }
      }
      return { cust, cli };
    };

    let rw = 0, seqOp = 0, seqRes = 0;

    const novaOp = (data, cliente, produto, prazo) => {
      const seg = SEGMENTOS[cliente.segmento], p = PRODUTOS[produto];
      const volume = Math.max(1000, Math.round((seg.ticket * Math.exp(0.45 * normal() - 0.101)) / 1000) * 1000);
      const spread = Math.max(3, Math.round(p.spread + normal() * p.spread * 0.12));
      return { id: 0, data, cliente: cliente.id, segmento: cliente.segmento, canal: cliente.canal, produto, prazo, indexador: p.indexador, volume, spread, receita: 0 };
    };

    for (const data of dias) {
      rw = rw * 0.97 + normal() * 0.025;
      let fator = Math.exp(rw);
      if (ultimosDoMes.has(data)) fator *= 1.2;
      if (data >= '2025-12-15' && data <= '2026-01-09') fator *= 0.8;
      if (data.slice(5, 7) === '07') fator *= 0.92;
      let fatorResgate = Math.exp(-rw * 0.8);
      if (data.slice(5, 7) === '01' || data.slice(5, 7) === '02') fatorResgate *= 1.25;
      const semana = U.semana(data), mes = U.mes(data);

      /* aplicações */
      for (const [segmento, seg] of Object.entries(SEGMENTOS)) {
        const n = poisson(seg.ops * fator);
        for (let k = 0; k < n; k++) {
          const cliente = sortear(segmento, data);
          const produto = escolher(seg.mix);
          const p = PRODUTOS[produto];
          const prazo = escolherLista(p.prazos, p.pesosPrazo);
          const base = novaOp(data, cliente, produto, prazo);

          let descartar = false;
          const lote = [base];
          for (const ini of comEfeito) {
            if (data < ini.inicio || data > ini.fim) continue;
            const can = ini.canibalizacaoPlantada;
            if (can && casa(base, can.escopo) && rnd() < can.fracao) descartar = true;
            const ef = ini.efeitoPlantado;
            if (ef && ef.volume < 0 && casa(base, ini.escopo) && rnd() < -ef.volume) descartar = true;
            if (ef && ef.volume > 0 && casa(base, ini.escopo)) {
              let extra = Math.floor(ef.volume) + (rnd() < ef.volume % 1 ? 1 : 0);
              while (extra-- > 0) lote.push(novaOp(data, cliente, produto, prazo));
            }
          }
          if (descartar) lote.shift();

          for (const op of lote) {
            for (const ini of comEfeito) {
              const ef = ini.efeitoPlantado;
              if (ef && ef.spreadBps && data >= ini.inicio && data <= ini.fim && casa(op, ini.escopo)) {
                op.spread = Math.max(3, op.spread + ef.spreadBps);
              }
              if (ef && ef.spreadPiso && data >= ini.inicio && data <= ini.fim && casa(op, ini.escopo)) {
                op.spread = Math.max(op.spread, ef.spreadPiso + Math.round(rnd() * 4));
              }
            }
            op.receita = Math.round((op.volume * op.spread) / 10000);
            op.id = ++seqOp;
            ops.push(op);
            cliente.pos[produto] = (cliente.pos[produto] || 0) + op.volume;
            const chave = `${op.produto}|${op.prazo}|${op.segmento}|${op.canal}`;
            somar(cuboFluxo, semana, chave, op);
            somar(mesFluxo, mes, chave, op);
          }
        }
      }

      /* resgates e vencimentos */
      for (const c of clientes) {
        if (c.entrada > data) continue;
        for (const p in c.pos) {
          const saldo = c.pos[p];
          if (saldo <= 0) continue;
          let prob = RESGATE_DIA * fatorResgate;
          if (c.retencao) for (const ini of c.retencao) {
            if (data >= ini.inicio && data <= ini.fim && casa({ segmento: c.segmento, canal: c.canal, produto: p }, ini.escopo)) prob *= ini.efeitoResgate;
          }
          if (rnd() >= prob) continue;
          const vencimento = rnd() < 0.45;
          const valor = vencimento ? saldo : Math.round(saldo * (0.2 + 0.6 * rnd()));
          c.pos[p] = saldo - valor;
          resgates.push({ id: ++seqRes, data, cliente: c.id, segmento: c.segmento, canal: c.canal, produto: p, valor, tipo: vencimento ? 'Vencimento' : 'Resgate antecipado' });
          const chave = `${p}|${c.segmento}|${c.canal}`;
          somar(cuboResgate, semana, chave, valor);
          somar(mesResgate, mes, chave, valor);
        }
      }

      /* rendimento mensal e fotos */
      if (fimDoMes.has(data)) {
        for (const c of clientes) {
          for (const p in c.pos) {
            const v = c.pos[p];
            if (v <= 0) continue;
            const r = Math.round(v * PRODUTOS[p].rend);
            c.pos[p] = v + r;
            somar(mesRendimento, mes, `${c.segmento}|${c.canal}|${p}`, r);
          }
        }
        fotosMes.set(mes, foto(data));
      }
      if (fimDaSemana.has(data)) fotosSemana.set(semana, foto(data));
    }

    /* foto inicial (antes do primeiro dia) para a ponte da custódia */
    return { ops, resgates, clientes, cuboFluxo, cuboResgate, mesFluxo, mesResgate, mesRendimento, fotosSemana, fotosMes };
  }

  function taxaCliente(op) {
    const p = PRODUTOS[op.produto];
    if (op.produto === 'TPF') return op.prazo === 1 ? 'Selic + 0,06%' : `IPCA + ${U.num(7.1 + op.prazo * 0.05, 2)}%`;
    if (p.indexador === 'CDI') return `${U.num(104 + op.prazo * 3 - (op.spread - p.spread) / 4, 1)}% CDI`;
    return `IPCA + ${U.num(7.6 + op.prazo * 0.08 - (op.spread - p.spread) / 100, 2)}%`;
  }

  /* metas mensais padrão, definidas a partir dos três primeiros meses (nov a jan) */
  function metasPadrao(D) {
    const M = A.metricas;
    const meses = [];
    for (let m = 1; m <= 12; m++) meses.push(`2026-${String(m).padStart(2, '0')}`);
    const base = ['2025-11', '2025-12', '2026-01'];
    const arred = (v, passo) => Math.round(v / passo) * passo;
    const receitaBase = U.media(base, (ym) => M.mensal('receita', null, ym));
    const custJan = M.mensal('custodia', null, '2026-01');
    const cliJan = M.mensal('clientes', null, '2026-01');
    const metas = { receita: {}, captacao: {}, custodia: {}, clientes: {}, roa: {} };
    const roaBase = U.media(base, (ym) => M.mensal('roa', null, ym));
    meses.forEach((ym, i) => {
      const m = i + 1;
      const sazonal = m === 1 ? 0.85 : m === 7 ? 0.93 : m === 12 ? 0.9 : 1;
      metas.receita[ym] = arred(receitaBase * 1.06 * sazonal, 50000);
      metas.captacao[ym] = arred(custJan * 0.01 * (m <= 2 ? 0.4 : 1), 1e6);
      metas.custodia[ym] = arred(custJan * Math.pow(1.011, i), 1e7);
      metas.clientes[ym] = arred(cliJan * Math.pow(1.004, i), 10);
      metas.roa[ym] = Math.round(roaBase * (1 + 0.004 * i) * 10) / 10;
    });
    return metas;
  }

  A.dados = {
    INICIO, DATA_BASE, PRODUTOS, SEGMENTOS, CANAIS, PRAZOS, ALAVANCAS, PARAMETROS,
    iniciativasBase: INICIATIVAS,
    swot: SWOT,
    taxaCliente,
    carregar() {
      if (this.ops) return this;
      Object.assign(this, gerar(INICIATIVAS));
      this.metas = metasPadrao(this);
      return this;
    },
  };
})(window.Alavanca);
