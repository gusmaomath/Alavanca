/* Alavanca — pedaços de interface reaproveitados entre as telas */
(function (A) {
  'use strict';
  const U = A.util;

  const VEREDITOS = {
    positivo: { texto: 'Efeito positivo', classe: 'v-ganho' },
    negativo: { texto: 'Efeito negativo', classe: 'v-perda' },
    inconclusivo: { texto: 'Sem efeito claro', classe: 'v-neutro' },
    parcial: { texto: 'Leitura parcial', classe: 'v-parcial' },
  };

  const GUARDA = {
    ok: { texto: 'Dentro do limite', classe: 'v-ganho' },
    atencao: { texto: 'Atenção', classe: 'v-alerta' },
    violado: { texto: 'Limite rompido', classe: 'v-perda' },
    'sem-leitura': { texto: 'Sem leitura', classe: 'v-neutro' },
  };

  const C = {
    etapa(id) {
      const e = A.estado.ETAPAS.find((x) => x.id === id);
      return `<span class="etapa etapa-${id}">${e ? e.nome : id}</span>`;
    },

    veredito(r) {
      if (!r || r.status !== 'ok') return '';
      const v = VEREDITOS[r.veredito];
      return `<span class="veredito ${v.classe}">${v.texto}</span>`;
    },

    guarda(status) {
      const g = GUARDA[status];
      return `<span class="veredito ${g.classe}">${g.texto}</span>`;
    },

    statusLeitura(r) {
      const msg = {
        futuro: 'Começa depois da data-base dos dados.',
        cedo: 'Menos de duas semanas completas de execução. A leitura sai em breve.',
        'sem-controle': 'Sem grupo de controle, não há como separar o efeito do movimento do mercado.',
        'sem-janela': 'Defina o início e o fim da janela.',
        'sem-base': 'O recorte não tem custódia para servir de base.',
        'sem-dados': 'O recorte não teve movimento suficiente no período.',
      };
      return msg[r.status] || '';
    },

    escopo(esc) {
      return U.esc(A.impacto.descreverEscopo(esc));
    },

    gate(g) {
      return `<ul class="gate">${g.itens.map((i) => `<li class="${i.ok ? 'ok' : 'pendente'} ${i.nivel}">
        <span class="gate-marca" aria-hidden="true">${i.ok ? '✓' : i.nivel === 'recomendado' ? '!' : ''}</span>
        <span>${U.esc(i.texto)}${i.nivel === 'recomendado' ? ' <small>recomendado</small>' : ''}</span>
        <span class="sr">${i.ok ? 'concluído' : 'pendente'}</span></li>`).join('')}</ul>`;
    },

    pctIC(r) {
      return `IC 95%: ${U.pct(r.ic[0])} a ${U.pct(r.ic[1])}`;
    },

    stepper(etapaAtual) {
      const idx = A.estado.ETAPAS.findIndex((e) => e.id === etapaAtual);
      return `<ol class="stepper">${A.estado.ETAPAS.map((e, i) => `<li class="${i < idx ? 'feito' : i === idx ? 'atual' : ''}" ${i === idx ? 'aria-current="step"' : ''}>
        <b>${e.nome}</b><span>${e.verbo}</span></li>`).join('')}</ol>`;
    },

    /* controle segmentado (abas): opcoes = [[valor, rótulo]] */
    abas(nome, opcoes, atual, rotulo) {
      return `<div class="abas" role="radiogroup" aria-label="${U.esc(rotulo)}">${opcoes.map(([v, t]) =>
        `<button type="button" role="radio" aria-checked="${v === atual}" data-aba="${nome}" data-valor="${U.esc(v)}">${U.esc(t)}</button>`).join('')}</div>`;
    },

    /* intervalo de confiança desenhado em torno do zero; escala = maior |valor| do eixo */
    intervalo(r, escala, limite) {
      if (!r || r.status !== 'ok') return '<span class="vazio">sem leitura</span>';
      const W = 180, H = 22, meio = W / 2;
      const x = (v) => Math.max(2, Math.min(W - 2, meio + (v / escala) * (meio - 6)));
      const cls = r.veredito === 'positivo' ? 'ic-ganho' : r.veredito === 'negativo' ? 'ic-perda' : 'ic-neutro';
      const lim = limite != null ? `<line x1="${x(-limite)}" x2="${x(-limite)}" y1="2" y2="${H - 2}" class="ic-limite"/>` : '';
      return `<svg class="ic" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${U.esc(C.pctIC(r))}">
        <line x1="${meio}" x2="${meio}" y1="0" y2="${H}" class="ic-zero"/>${lim}
        <line x1="${x(r.ic[0])}" x2="${x(r.ic[1])}" y1="${H / 2}" y2="${H / 2}" class="${cls}" stroke-width="5" stroke-linecap="round"/>
        <circle cx="${x(r.efeito)}" cy="${H / 2}" r="4.5" class="${cls}-ponto"/>
      </svg>`;
    },

    saude(itens) {
      return `<ul class="saude">${itens.map((i) => `<li class="${i.ok ? 'ok' : 'alerta'}">
        <span class="saude-marca" aria-hidden="true">${i.ok ? '✓' : '!'}</span>
        <div><b>${U.esc(i.texto)}</b><p>${U.esc(i.detalhe)}</p></div></li>`).join('')}</ul>`;
    },
  };

  A.comp = C;
  A.views = A.views || {};
})(window.Alavanca);
