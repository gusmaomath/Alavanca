/* Alavanca — estado local (iniciativas criadas e mudanças de etapa ficam no navegador) */
(function (A) {
  'use strict';
  const CHAVE = 'alavanca.v1';
  let memoria = null;

  function ler() {
    if (memoria) return memoria;
    try {
      memoria = JSON.parse(localStorage.getItem(CHAVE)) || {};
    } catch (e) {
      memoria = {};
    }
    memoria.alteracoes = memoria.alteracoes || {};
    memoria.criadas = memoria.criadas || [];
    memoria.metas = memoria.metas || {};
    memoria.checkins = memoria.checkins || {};
    memoria.okrs = memoria.okrs || [];
    return memoria;
  }

  function gravar() {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(memoria));
    } catch (e) {
      /* sem armazenamento disponível: o estado vale só nesta sessão */
    }
  }

  const ETAPAS = [
    { id: 'plan', nome: 'Plan', verbo: 'Planejar', descricao: 'Hipótese, meta, escopo e controle' },
    { id: 'do', nome: 'Do', verbo: 'Executar', descricao: 'Aplicar e registrar o que foi feito' },
    { id: 'check', nome: 'Check', verbo: 'Medir', descricao: 'Comparar com o controle' },
    { id: 'act', nome: 'Act', verbo: 'Agir', descricao: 'Escalar, ajustar ou encerrar' },
  ];

  /* check-ins de exemplo do catálogo */
  const CHECKINS_BASE = {
    'T4-O1-KR1': [{ data: '2026-11-13', confianca: 'media', texto: 'Piso de ROA da Alta Renda ajuda, mas o mix de outubro puxou para Tesouro.' }],
    'T4-O2-KR1': [{ data: '2026-11-13', confianca: 'baixa', texto: 'Institucional resgatou forte em outubro. Renovação ativa ainda rodando na Alta Renda.' }],
    'T4-O3-KR2': [{ data: '2026-11-13', confianca: 'media', texto: 'Nenhuma iniciativa mira esse KR ainda. Avaliar campanha de primeira LCA.' }],
  };

  const DECISOES = {
    escalar: 'Escalar',
    ajustar: 'Ajustar e testar de novo',
    encerrar: 'Encerrar',
  };

  A.estado = {
    ETAPAS,
    DECISOES,

    iniciativas() {
      const s = ler();
      const base = A.dados.iniciativasBase.map((i) => ({ ...i, ...(s.alteracoes[i.id] || {}) }));
      const criadas = s.criadas.map((i) => ({ ...i, ...(s.alteracoes[i.id] || {}) }));
      return [...base, ...criadas];
    },

    iniciativa(id) {
      return this.iniciativas().find((i) => i.id === id);
    },

    proximoId() {
      const n = this.iniciativas().map((i) => +i.id.replace('INI-', '')).reduce((a, b) => Math.max(a, b), 0) + 1;
      return `INI-${String(n).padStart(2, '0')}`;
    },

    criar(ini) {
      ler().criadas.push(ini);
      gravar();
      return ini;
    },

    alterar(id, patch) {
      const s = ler();
      s.alteracoes[id] = { ...(s.alteracoes[id] || {}), ...patch };
      gravar();
    },

    registrarExecucao(id, texto) {
      const ini = this.iniciativa(id);
      const execucao = [...(ini.execucao || []), { data: A.dados.DATA_BASE, texto }];
      this.alterar(id, { execucao });
    },

    meta(kpi, ym) {
      const s = ler();
      const v = s.metas[kpi]?.[ym];
      return v != null ? v : A.dados.metas[kpi]?.[ym];
    },

    definirMeta(kpi, ym, valor) {
      const s = ler();
      s.metas[kpi] = s.metas[kpi] || {};
      if (valor == null) delete s.metas[kpi][ym]; else s.metas[kpi][ym] = valor;
      gravar();
    },

    checkins(krId) {
      return [...(CHECKINS_BASE[krId] || []), ...(ler().checkins[krId] || [])];
    },

    registrarCheckin(krId, checkin) {
      const s = ler();
      s.checkins[krId] = [...(s.checkins[krId] || []), { data: A.dados.DATA_BASE, ...checkin }];
      gravar();
    },

    okrsCriados() {
      return ler().okrs;
    },

    criarOkr(okr) {
      ler().okrs.push(okr);
      gravar();
    },

    restaurar() {
      memoria = { alteracoes: {}, criadas: [], metas: {}, checkins: {}, okrs: [] };
      gravar();
    },

    temAlteracoes() {
      const s = ler();
      return s.criadas.length > 0 || s.okrs.length > 0 || Object.keys(s.alteracoes).length > 0 || Object.keys(s.checkins).length > 0
        || Object.values(s.metas).some((m) => Object.keys(m).length);
    },
  };
})(window.Alavanca);
