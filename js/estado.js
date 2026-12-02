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

    restaurar() {
      memoria = { alteracoes: {}, criadas: [] };
      gravar();
    },

    temAlteracoes() {
      const s = ler();
      return s.criadas.length > 0 || Object.keys(s.alteracoes).length > 0;
    },
  };
})(window.Alavanca);
