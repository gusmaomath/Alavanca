/* Aprendizados: base pesquisável das iniciativas já medidas, com resultado e decisão */
(function (A) {
  'use strict';
  const U = A.util, C = A.comp, I = A.impacto;
  let filtro = { busca: '', alavanca: '', resultado: '', segmento: '' };

  function lista() {
    return A.estado.iniciativas()
      .map((ini) => ({ ini, r: I.did(ini) }))
      .filter(({ ini, r }) => r.status === 'ok' && (ini.etapa === 'check' || ini.etapa === 'act' || !r.parcial));
  }

  function filtrar(itens) {
    const q = filtro.busca.trim().toLowerCase();
    return itens.filter(({ ini, r }) => {
      if (filtro.alavanca && ini.alavanca !== filtro.alavanca) return false;
      if (filtro.resultado && r.veredito !== filtro.resultado) return false;
      if (filtro.segmento && !(ini.escopo.segmentos || []).includes(filtro.segmento)) return false;
      if (q && ![ini.id, ini.titulo, ini.hipotese, ini.decisao?.texto, ...(ini.execucao || []).map((e) => e.texto)].join(' ').toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function opcoes(pares, atual, vazio) {
    return `<option value="">${vazio}</option>${pares.map(([v, t]) => `<option value="${U.esc(v)}" ${v === atual ? 'selected' : ''}>${U.esc(t)}</option>`).join('')}`;
  }

  function resumoPorAlavanca(itens) {
    const g = U.agrupar(itens, (x) => x.ini.alavanca);
    return [...g.entries()].map(([k, xs]) => ({
      nome: A.dados.ALAVANCAS[k] || k, n: xs.length,
      pos: xs.filter((x) => x.r.veredito === 'positivo').length,
    })).sort((a, b) => b.n - a.n);
  }

  A.views.aprendizados = {
    titulo: 'Aprendizados',
    render() {
      const todos = lista();
      const itens = filtrar(todos);
      const porAlavanca = resumoPorAlavanca(todos);
      return `
      <header class="cabecalho">
        <div>
          <h1>Aprendizados</h1>
          <p class="sub">Tudo que a mesa já testou, com o resultado medido e o que foi decidido. Consulte antes de propor uma iniciativa parecida.</p>
        </div>
      </header>

      <section class="painel-bloco">
        <div class="bloco-topo"><h2>O que funciona, por alavanca</h2></div>
        <ul class="alavancas">${porAlavanca.map((a) => `<li><b>${U.esc(a.nome)}</b><span>${a.pos} de ${a.n} com efeito positivo</span>
          <span class="mini-trilho" aria-hidden="true"><span style="width:${(a.pos / a.n) * 100}%"></span></span></li>`).join('')}</ul>
      </section>

      <form class="filtros" aria-label="Filtros">
        <label class="busca">Buscar<input type="search" name="busca" value="${U.esc(filtro.busca)}" placeholder="Ex.: spread, LCA, vencimento"></label>
        <label>Alavanca<select name="alavanca">${opcoes(Object.entries(A.dados.ALAVANCAS), filtro.alavanca, 'Todas')}</select></label>
        <label>Segmento<select name="segmento">${opcoes(Object.keys(A.dados.SEGMENTOS).map((s) => [s, s]), filtro.segmento, 'Todos')}</select></label>
        <label>Resultado<select name="resultado">${opcoes([['positivo', 'Efeito positivo'], ['inconclusivo', 'Sem efeito claro'], ['negativo', 'Efeito negativo']], filtro.resultado, 'Todos')}</select></label>
      </form>
      <p class="totais"><span><b>${itens.length}</b> de ${todos.length} iniciativas medidas</span></p>

      <ul class="aprendizados">${itens.map(({ ini, r }) => {
        const gs = I.guardrails(ini).filter((g) => g.status !== 'ok');
        return `<li class="aprendizado">
          <div class="ap-topo"><a href="#/iniciativa/${ini.id}" class="ap-titulo"><span class="cartao-id">${ini.id}</span> ${U.esc(ini.titulo)}</a>${C.etapa(ini.etapa)}</div>
          <p class="ap-meta"><span>${U.esc(A.dados.ALAVANCAS[ini.alavanca] || '')}</span><span>${U.esc(I.descreverEscopo(ini.escopo))}</span><span>${U.janela(ini.inicio, ini.fim)}</span></p>
          <p class="ap-resultado">${C.veredito(r)} <b class="${r.efeito >= 0 ? 'ganho' : 'perda'}">${U.esc(A.metricas.get(r.metrica).nome)}: ${U.esc(I.formatarEfeito(r))}</b> <span>${U.esc(C.pctIC(r))}</span>
            ${gs.map((g) => `${C.guarda(g.status)} <span>${U.esc(A.metricas.get(g.metrica).nome)}</span>`).join(' ')}</p>
          ${ini.decisao ? `<p class="ap-decisao"><b>${U.esc(A.estado.DECISOES[ini.decisao.tipo])}.</b> ${U.esc(ini.decisao.texto)}</p>` : '<p class="ap-decisao vazio">Ainda sem decisão registrada.</p>'}
        </li>`;
      }).join('') || '<li class="vazio">Nenhuma iniciativa com esses filtros.</li>'}</ul>`;
    },

    montar(raiz) {
      const f = raiz.querySelector('.filtros');
      f.addEventListener('submit', (ev) => ev.preventDefault());
      f.addEventListener('change', (ev) => { filtro[ev.target.name] = ev.target.value; A.app.renderizar(); });
      let t;
      f.busca.addEventListener('input', (ev) => {
        clearTimeout(t);
        t = setTimeout(() => {
          filtro.busca = ev.target.value;
          A.app.renderizar();
          const campo = document.querySelector('.filtros [name="busca"]');
          if (campo) { campo.focus(); campo.setSelectionRange(campo.value.length, campo.value.length); }
        }, 250);
      });
    },
  };
})(window.Alavanca);
