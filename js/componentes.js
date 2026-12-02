/* Alavanca — pedaços de interface reaproveitados entre as telas */
(function (A) {
  'use strict';
  const U = A.util;

  const VEREDITOS = {
    positivo: { texto: 'Efeito positivo', classe: 'v-ganho' },
    negativo: { texto: 'Efeito negativo', classe: 'v-perda' },
    inconclusivo: { texto: 'Sem efeito claro', classe: 'v-neutro' },
  };

  const C = {
    etapa(id) {
      const e = A.estado.ETAPAS.find((x) => x.id === id);
      return `<span class="etapa etapa-${id}">${e ? e.nome : id}</span>`;
    },

    veredito(r) {
      if (!r || r.status !== 'ok') return '';
      const v = VEREDITOS[r.veredito];
      return `<span class="veredito ${v.classe}">${v.texto}${r.parcial ? ' (parcial)' : ''}</span>`;
    },

    statusLeitura(r) {
      const msg = {
        futuro: 'Começa depois da data-base dos dados.',
        cedo: 'Menos de duas semanas de execução. A leitura sai em breve.',
        'sem-controle': 'Sem grupo de controle, não há como separar o efeito do movimento do mercado.',
        'sem-janela': 'Defina o início e o fim da janela.',
      };
      return msg[r.status] || '';
    },

    escopo(esc) {
      return U.esc(A.impacto.descreverEscopo(esc));
    },

    gate(g) {
      return `<ul class="gate">${g.itens.map((i) => `<li class="${i.ok ? 'ok' : 'pendente'}">
        <span class="gate-marca" aria-hidden="true">${i.ok ? '✓' : ''}</span>
        <span>${U.esc(i.texto)}</span><span class="sr">${i.ok ? 'concluído' : 'pendente'}</span></li>`).join('')}</ul>`;
    },

    pctIC(r) {
      return `IC 95%: ${U.pct(r.ic[0])} a ${U.pct(r.ic[1])}`;
    },

    stepper(etapaAtual) {
      const idx = A.estado.ETAPAS.findIndex((e) => e.id === etapaAtual);
      return `<ol class="stepper">${A.estado.ETAPAS.map((e, i) => `<li class="${i < idx ? 'feito' : i === idx ? 'atual' : ''}" ${i === idx ? 'aria-current="step"' : ''}>
        <b>${e.nome}</b><span>${e.verbo}</span></li>`).join('')}</ol>`;
    },
  };

  A.comp = C;
  A.views = A.views || {};
})(window.Alavanca);
