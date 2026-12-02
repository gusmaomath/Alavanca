/* SWOT quantificado: cada item traz um número da base e as iniciativas que nasceram dele */
(function (A) {
  'use strict';
  const U = A.util;

  const QUADRANTES = [
    { id: 'forcas', nome: 'Forças', dica: 'O que a mesa já faz melhor que a média' },
    { id: 'fraquezas', nome: 'Fraquezas', dica: 'Onde a mesa perde receita hoje' },
    { id: 'oportunidades', nome: 'Oportunidades', dica: 'O que o mercado está oferecendo' },
    { id: 'ameacas', nome: 'Ameaças', dica: 'O que pode tirar receita da mesa' },
  ];

  A.views.swot = {
    titulo: 'SWOT',
    render() {
      const inis = A.estado.iniciativas();
      return `
      <header class="cabecalho">
        <div>
          <h1>SWOT da mesa</h1>
          <p class="sub">Revisado a cada trimestre. Os números vêm dos últimos seis meses da base de fluxo; itens sem número dependem de leitura de mercado.</p>
        </div>
      </header>
      <div class="swot">
        ${QUADRANTES.map((q) => `
          <section class="quadrante q-${q.id}" aria-labelledby="q-${q.id}">
            <header><h2 id="q-${q.id}">${q.nome}</h2><p>${q.dica}</p></header>
            <ul>${A.dados.swot.filter((s) => s.quadrante === q.id).map((s) => {
              const ev = s.evidencia ? A.impacto.evidencia(s.evidencia, A.dados.ops) : null;
              const filhas = inis.filter((i) => i.origem === s.id);
              return `<li class="swot-item">
                <span class="swot-id">${s.id}</span>
                <p>${U.esc(s.texto)}</p>
                ${ev ? `<p class="swot-evidencia">${U.esc(ev)}</p>` : '<p class="swot-evidencia sem">Sem métrica na base de fluxo</p>'}
                <div class="swot-filhas">
                  ${filhas.map((f) => `<a href="#/iniciativa/${f.id}" class="chip-link">${f.id}</a>`).join('')}
                  <a href="#/nova?origem=${s.id}" class="botao-link">Criar iniciativa</a>
                </div>
              </li>`;
            }).join('')}</ul>
          </section>`).join('')}
      </div>`;
    },
  };
})(window.Alavanca);
