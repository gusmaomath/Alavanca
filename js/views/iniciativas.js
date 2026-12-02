/* Iniciativas: quadro PDCA e linha do tempo */
(function (A) {
  'use strict';
  const U = A.util, C = A.comp;
  let modo = 'quadro';

  function cartao(ini, todas) {
    let rodape = '';
    if (ini.etapa === 'plan') {
      const g = A.impacto.gate(ini, todas);
      rodape = `<span class="progresso ${g.ok ? 'pronto' : ''}">${g.ok ? 'Pronta para executar' : `${g.feitos} de ${g.total} itens obrigatórios`}</span>`;
    } else {
      const r = A.impacto.did(ini);
      if (r.status === 'ok') {
        rodape = `${C.veredito(r)}<b class="${r.efeito >= 0 ? 'ganho' : 'perda'}">${U.esc(A.impacto.formatarEfeito(r))}</b>`;
        const rompidos = A.impacto.guardrails(ini).filter((g) => g.status === 'violado');
        if (rompidos.length) rodape += `<span class="veredito v-perda">Proteção rompida</span>`;
      } else {
        rodape = `<span class="progresso">${U.esc(C.statusLeitura(r))}</span>`;
      }
      if (ini.decisao) rodape += `<span class="decisao-tag">${U.esc(A.estado.DECISOES[ini.decisao.tipo])}</span>`;
    }
    return `<li><a class="cartao" href="#/iniciativa/${ini.id}">
      <span class="cartao-topo"><span class="cartao-id">${ini.id}</span><span class="cartao-alavanca">${U.esc(A.dados.ALAVANCAS[ini.alavanca] || 'Sem alavanca')}</span></span>
      <span class="cartao-titulo">${U.esc(ini.titulo)}</span>
      <span class="cartao-meta"><span>${ini.inicio && ini.fim ? U.janela(ini.inicio, ini.fim) : 'Janela não definida'}</span><span>${U.esc(A.metricas.get(ini.kpi).curto)}</span><span>${U.esc(ini.responsavel || 'Sem responsável')}</span></span>
      <span class="cartao-rodape">${rodape}</span>
    </a></li>`;
  }

  function quadro(todas) {
    return `<div class="quadro">
      ${A.estado.ETAPAS.map((e) => {
        const lista = todas.filter((i) => i.etapa === e.id);
        return `<section class="coluna coluna-${e.id}" aria-labelledby="col-${e.id}">
          <header><h2 id="col-${e.id}">${e.nome} <span>${e.verbo}</span></h2><p>${e.descricao}</p></header>
          <ul>${lista.map((i) => cartao(i, todas)).join('') || '<li class="vazio">Nenhuma iniciativa nesta etapa.</li>'}</ul>
        </section>`;
      }).join('')}
    </div>`;
  }

  function linhaDoTempo(todas) {
    const comJanela = todas.filter((i) => i.inicio && i.fim).sort((a, b) => (a.inicio > b.inicio ? 1 : -1));
    const de = '2026-01-01', ate = '2027-03-31';
    const total = U.diasEntre(de, ate);
    const pos = (d) => Math.max(0, Math.min(100, (U.diasEntre(de, d) / total) * 100));
    const meses = [];
    for (let ym = '2026-01'; ym <= '2027-03';) {
      meses.push(ym);
      const [a, m] = ym.split('-').map(Number);
      ym = m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, '0')}`;
    }
    const hoje = pos(A.dados.DATA_BASE);
    return `<div class="gantt" role="table" aria-label="Linha do tempo das iniciativas">
      <div class="gantt-linha gantt-cab" role="row">
        <span role="columnheader">Iniciativa</span>
        <div class="gantt-trilho" role="columnheader">${meses.map((ym) => `<span class="gantt-mes" style="left:${pos(`${ym}-01`)}%">${U.MESES[+ym.slice(5) - 1]}${ym.endsWith('-01') ? ` ${ym.slice(2, 4)}` : ''}</span>`).join('')}</div>
      </div>
      ${comJanela.map((i) => {
        const r = i.etapa === 'plan' ? null : A.impacto.did(i);
        const cls = r && r.status === 'ok' ? `g-${r.veredito}` : `g-${i.etapa}`;
        return `<div class="gantt-linha" role="row">
          <a role="cell" href="#/iniciativa/${i.id}" class="gantt-nome"><b>${i.id}</b> ${U.esc(i.titulo)}</a>
          <div class="gantt-trilho" role="cell">
            <span class="gantt-hoje" style="left:${hoje}%"></span>
            <a href="#/iniciativa/${i.id}" class="gantt-barra ${cls}" style="left:${pos(i.inicio)}%;width:${Math.max(1.2, pos(i.fim) - pos(i.inicio))}%" title="${U.esc(`${i.id}: ${U.janela(i.inicio, i.fim)}`)}">
              <span>${r && r.status === 'ok' ? U.esc(A.impacto.formatarEfeito(r)) : A.estado.ETAPAS.find((e) => e.id === i.etapa).nome}</span></a>
          </div>
        </div>`;
      }).join('')}
      <p class="legenda gantt-legenda"><span class="leg-q g-positivo"></span>Efeito positivo <span class="leg-q g-inconclusivo"></span>Sem efeito claro <span class="leg-q g-negativo"></span>Efeito negativo <span class="leg-q g-plan"></span>Planejada <span class="leg-hoje"></span>Data-base dos dados</p>
    </div>`;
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
        <div class="cabecalho-acoes">
          ${C.abas('modo', [['quadro', 'Quadro PDCA'], ['tempo', 'Linha do tempo']], modo, 'Visualização')}
          <a class="botao" href="#/nova">Nova iniciativa</a>
        </div>
      </header>
      ${modo === 'quadro' ? quadro(todas) : linhaDoTempo(todas)}`;
    },
    montar(raiz) {
      raiz.addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-aba="modo"]');
        if (!b) return;
        modo = b.dataset.valor;
        A.app.renderizar();
      });
    },
  };
})(window.Alavanca);
