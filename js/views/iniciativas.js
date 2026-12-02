/* Iniciativas: quadro PDCA */
(function (A) {
  'use strict';
  const U = A.util, C = A.comp;

  function cartao(ini, todas) {
    let rodape = '';
    if (ini.etapa === 'plan') {
      const g = A.impacto.gate(ini, todas);
      rodape = `<span class="progresso ${g.ok ? 'pronto' : ''}">${g.ok ? 'Pronta para executar' : `${g.feitos} de ${g.itens.length} itens do Plan`}</span>`;
    } else {
      const r = A.impacto.did(ini, A.dados.ops);
      if (r.status === 'ok') {
        rodape = `${C.veredito(r)}<b class="${r.efeito >= 0 ? 'ganho' : 'perda'}">${U.pct(r.efeito)}</b>`;
      } else {
        rodape = `<span class="progresso">${U.esc(C.statusLeitura(r))}</span>`;
      }
      if (ini.decisao) rodape += `<span class="decisao-tag">${U.esc(A.estado.DECISOES[ini.decisao.tipo])}</span>`;
    }
    return `<li><a class="cartao" href="#/iniciativa/${ini.id}">
      <span class="cartao-topo"><span class="cartao-id">${ini.id}</span><span class="cartao-alavanca">${U.esc(A.dados.ALAVANCAS[ini.alavanca] || 'Sem alavanca')}</span></span>
      <span class="cartao-titulo">${U.esc(ini.titulo)}</span>
      <span class="cartao-meta"><span>${ini.inicio && ini.fim ? U.janela(ini.inicio, ini.fim) : 'Janela não definida'}</span><span>${U.esc(ini.responsavel || 'Sem responsável')}</span></span>
      <span class="cartao-rodape">${rodape}</span>
    </a></li>`;
  }

  A.views.iniciativas = {
    titulo: 'Iniciativas',
    render() {
      const todas = A.estado.iniciativas();
      return `
      <header class="cabecalho">
        <div>
          <h1>Iniciativas</h1>
          <p class="sub">Cada iniciativa é um teste: hipótese, escopo, controle e uma decisão no fim.</p>
        </div>
        <a class="botao" href="#/nova">Nova iniciativa</a>
      </header>
      <div class="quadro">
        ${A.estado.ETAPAS.map((e) => {
          const lista = todas.filter((i) => i.etapa === e.id);
          return `<section class="coluna coluna-${e.id}" aria-labelledby="col-${e.id}">
            <header><h2 id="col-${e.id}">${e.nome} <span>${e.verbo}</span></h2><p>${e.descricao}</p></header>
            <ul>${lista.map((i) => cartao(i, todas)).join('') || '<li class="vazio">Nenhuma iniciativa nesta etapa.</li>'}</ul>
          </section>`;
        }).join('')}
      </div>`;
    },
  };
})(window.Alavanca);
