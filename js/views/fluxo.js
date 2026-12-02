/* Base de fluxo: boletas com filtros e marcação da iniciativa ativa */
(function (A) {
  'use strict';
  const U = A.util;
  const POR_PAGINA = 100;
  let filtro = { produto: '', segmento: '', canal: '', mes: '', iniciativa: '' };
  let limite = POR_PAGINA;

  function iniciativaDa(op, inis) {
    const i = inis.find((x) => x.inicio && op.data >= x.inicio && op.data <= x.fim && A.impacto.casa(op, x.escopo));
    if (i) return { id: i.id, papel: 'escopo' };
    const c = inis.find((x) => x.inicio && op.data >= x.inicio && op.data <= x.fim && A.impacto.casa(op, x.controle));
    return c ? { id: c.id, papel: 'controle' } : null;
  }

  function filtrar(inis) {
    return A.dados.ops.filter((o) => {
      if (filtro.produto && o.produto !== filtro.produto) return false;
      if (filtro.segmento && o.segmento !== filtro.segmento) return false;
      if (filtro.canal && o.canal !== filtro.canal) return false;
      if (filtro.mes && U.mes(o.data) !== filtro.mes) return false;
      if (filtro.iniciativa) {
        const t = iniciativaDa(o, inis);
        if (!t || t.id !== filtro.iniciativa) return false;
      }
      return true;
    });
  }

  function opcoes(lista, atual, vazio) {
    return `<option value="">${vazio}</option>${lista.map(([v, t]) => `<option value="${U.esc(v)}" ${v === atual ? 'selected' : ''}>${U.esc(t)}</option>`).join('')}`;
  }

  A.views.fluxo = {
    titulo: 'Base de fluxo',
    render() {
      const inis = A.estado.iniciativas();
      const ops = filtrar(inis);
      const tot = { receita: U.soma(ops, (o) => o.receita), volume: U.soma(ops, (o) => o.volume) };
      const meses = [...new Set(A.dados.ops.map((o) => U.mes(o.data)))].reverse();
      const linhas = ops.slice().reverse().slice(0, limite);

      return `
      <header class="cabecalho">
        <div>
          <h1>Base de fluxo</h1>
          <p class="sub">${U.num(A.dados.ops.length)} boletas fictícias de ${U.data(A.dados.INICIO)} a ${U.data(A.dados.DATA_BASE)}. A coluna Iniciativa mostra se a boleta caiu no escopo ou no controle de algum teste ativo.</p>
        </div>
      </header>
      <form class="filtros" aria-label="Filtros">
        <label>Produto<select name="produto">${opcoes(Object.entries(A.dados.PRODUTOS).map(([k, p]) => [k, p.nome]), filtro.produto, 'Todos')}</select></label>
        <label>Segmento<select name="segmento">${opcoes(Object.keys(A.dados.SEGMENTOS).map((s) => [s, s]), filtro.segmento, 'Todos')}</select></label>
        <label>Canal<select name="canal">${opcoes(A.dados.CANAIS.map((c) => [c, c]), filtro.canal, 'Todos')}</select></label>
        <label>Mês<select name="mes">${opcoes(meses.map((m) => [m, U.nomeMes(m)]), filtro.mes, 'Todos')}</select></label>
        <label>Iniciativa<select name="iniciativa">${opcoes(inis.filter((i) => i.inicio <= A.dados.DATA_BASE).map((i) => [i.id, i.id]), filtro.iniciativa, 'Todas')}</select></label>
        <button type="button" class="botao-link" data-acao="limpar">Limpar filtros</button>
      </form>
      <p class="totais"><span><b>${U.num(ops.length)}</b> boletas</span><span><b>${U.brlCompacto(tot.volume)}</b> de volume</span><span><b>${U.brlCompacto(tot.receita)}</b> de receita</span><span><b>${tot.volume ? U.num((tot.receita / tot.volume) * 10000, 1) : '0'} bps</b> de ROA</span></p>
      <div class="rolagem">
        <table class="tabela">
          <thead><tr><th>Data</th><th>Produto</th><th>Prazo</th><th>Segmento</th><th>Canal</th><th class="n">Volume</th><th>Taxa cliente</th><th class="n">Spread</th><th class="n">Receita</th><th>Iniciativa</th></tr></thead>
          <tbody>${linhas.map((o) => {
            const t = iniciativaDa(o, inis);
            return `<tr>
              <td>${U.data(o.data)}</td><td>${U.esc(A.dados.PRODUTOS[o.produto].nome)}</td><td>${o.prazo}a</td>
              <td>${U.esc(o.segmento)}</td><td>${U.esc(o.canal)}</td><td class="n">${U.brl(o.volume)}</td>
              <td>${U.esc(A.dados.taxaCliente(o))}</td><td class="n">${o.spread} bps</td><td class="n">${U.brl(o.receita)}</td>
              <td>${t ? `<a href="#/iniciativa/${t.id}" class="tag-ini ${t.papel}">${t.id} ${t.papel}</a>` : ''}</td>
            </tr>`;
          }).join('')}</tbody>
        </table>
      </div>
      ${ops.length > limite ? `<div class="acoes"><button class="botao secundario" data-acao="mais">Mostrar mais ${POR_PAGINA}</button></div>` : ''}`;
    },

    montar(raiz) {
      raiz.querySelector('.filtros').addEventListener('change', (ev) => {
        filtro[ev.target.name] = ev.target.value;
        limite = POR_PAGINA;
        A.app.renderizar();
      });
      raiz.addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-acao]');
        if (!b) return;
        if (b.dataset.acao === 'limpar') { filtro = { produto: '', segmento: '', canal: '', mes: '', iniciativa: '' }; limite = POR_PAGINA; A.app.renderizar(); }
        if (b.dataset.acao === 'mais') { limite += POR_PAGINA; A.app.renderizar(); }
      });
    },
  };
})(window.Alavanca);
