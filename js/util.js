/* Alavanca — utilitários de formatação e datas (todas as datas em ISO 'AAAA-MM-DD', tratadas em UTC) */
window.Alavanca = window.Alavanca || {};
(function (A) {
  'use strict';

  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const DIA = 86400000;

  const menos = (s) => s.replace('-', '−');

  const U = {
    MESES,
    MESES_LONGOS,

    esc(s) {
      return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    },

    brl(v) {
      return menos(v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }));
    },

    brlCompacto(v) {
      const a = Math.abs(v);
      const s = v < 0 ? '−' : '';
      if (a >= 1e9) return `${s}R$ ${(a / 1e9).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} bi`;
      if (a >= 1e6) return `${s}R$ ${(a / 1e6).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} mi`;
      if (a >= 1e3) return `${s}R$ ${(a / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
      return `${s}R$ ${a.toFixed(0)}`;
    },

    pct(v, casas = 1, sinal = true) {
      if (!isFinite(v)) return '—';
      if (Math.abs(v * 100) < 0.5 * Math.pow(10, -casas)) v = 0;
      const txt = (v * 100).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
      return (sinal && v > 0 ? '+' : '') + menos(txt) + '%';
    },

    num(v, casas = 0) {
      if (Math.abs(v) < 0.5 * Math.pow(10, -casas)) v = 0;
      return menos(v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }));
    },

    ms(iso) {
      return Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
    },

    iso(ms) {
      return new Date(ms).toISOString().slice(0, 10);
    },

    addDias(iso, n) {
      return U.iso(U.ms(iso) + n * DIA);
    },

    diasEntre(a, b) {
      return Math.round((U.ms(b) - U.ms(a)) / DIA);
    },

    diaSemana(iso) {
      return new Date(U.ms(iso)).getUTCDay();
    },

    /* segunda-feira da semana de uma data */
    semana(iso) {
      const d = U.diaSemana(iso);
      return U.addDias(iso, d === 0 ? -6 : 1 - d);
    },

    mes(iso) {
      return iso.slice(0, 7);
    },

    data(iso) {
      return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
    },

    dataCurta(iso) {
      return `${+iso.slice(8, 10)} ${MESES[+iso.slice(5, 7) - 1]}`;
    },

    janela(a, b) {
      return `${U.dataCurta(a)} a ${U.dataCurta(b)} ${b.slice(0, 4)}`;
    },

    nomeMes(ym) {
      return `${MESES_LONGOS[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
    },

    soma(arr, f = (x) => x) {
      let s = 0;
      for (const x of arr) s += f(x);
      return s;
    },

    media(arr, f = (x) => x) {
      return arr.length ? U.soma(arr, f) / arr.length : 0;
    },

    variancia(arr) {
      if (arr.length < 2) return 0;
      const m = U.media(arr);
      return U.soma(arr, (x) => (x - m) ** 2) / (arr.length - 1);
    },

    agrupar(arr, chave) {
      const m = new Map();
      for (const x of arr) {
        const k = typeof chave === 'function' ? chave(x) : x[chave];
        if (!m.has(k)) m.set(k, []);
        m.get(k).push(x);
      }
      return m;
    },
  };

  A.util = U;
})(window.Alavanca);
