/* Metas mensais: editáveis, com realizado e quanto as iniciativas cobriram do resultado */
(function (A) {
  'use strict';
  const U = A.util, C = A.comp, M = A.metricas;
  const KPIS = ['receita', 'captacao', 'roa', 'custodia', 'clientes'];
  let kpi = 'receita';

  /* incremental medido de cada iniciativa positiva, distribuído igualmente pelas semanas da janela */
  function contribuicao(id) {
    const porMes = {};
    for (const ini of A.estado.iniciativas()) {
      const r = A.impacto.did(ini, id);
      if (r.status !== 'ok' || r.veredito !== 'positivo') continue;
      const parte = r.incremental / r.pos.length;
      for (const s of r.pos) {
        const ym = U.mes(U.addDias(s, 3));
        porMes[ym] = porMes[ym] || { valor: 0, ids: new Set() };
        porMes[ym].valor += parte;
        porMes[ym].ids.add(ini.id);
      }
    }
    return porMes;
  }

  /* por que o ROA mudou: margem dentro de cada produto contra migração entre produtos */
  function pontesRoa() {
    const fim = U.mes(A.dados.DATA_BASE);
    const meses = Object.keys(A.dados.metas.roa).filter((ym) => ym <= fim);
    const rec = (p, ym) => M.mensal('receita', { produtos: [p] }, ym), vol = (p, ym) => M.mensal('volume', { produtos: [p] }, ym);
    const prods = Object.keys(A.dados.PRODUTOS);
    const linhas = meses.slice(1).map((ym, i) => {
      const ant = meses[i];
      const V0 = U.soma(prods, (p) => vol(p, ant)), V1 = U.soma(prods, (p) => vol(p, ym));
      let mix = 0, margem = 0;
      for (const p of prods) {
        const v0 = vol(p, ant), v1 = vol(p, ym);
        const m0 = v0 ? rec(p, ant) / v0 : 0, m1 = v1 ? rec(p, ym) / v1 : m0;
        mix += (v1 / V1 - v0 / V0) * m0;
        margem += (v1 / V1) * (m1 - (v0 ? m0 : m1));
      }
      return { ym, mix: mix * 1e4, margem: margem * 1e4, roa: M.mensal('roa', null, ym) };
    });
    return `<div class="ponte-roa">
      <h3 class="sub-bloco">Por que o ROA mudou em relação ao mês anterior</h3>
      <div class="rolagem-leve"><table class="tabela compacta">
        <thead><tr><th>Mês</th><th>ROA</th><th>Efeito mix</th><th>Efeito margem</th></tr></thead>
        <tbody>${linhas.map((l) => `<tr><th scope="row">${U.esc(U.nomeMes(l.ym))}</th><td>${U.num(l.roa, 1)} bps</td>
          <td class="${l.mix >= 0 ? 'ganho' : 'perda'}">${l.mix >= 0 ? '+' : ''}${U.num(l.mix, 1)} bps</td>
          <td class="${l.margem >= 0 ? 'ganho' : 'perda'}">${l.margem >= 0 ? '+' : ''}${U.num(l.margem, 1)} bps</td></tr>`).join('')}</tbody>
      </table></div>
      <p class="explica">Mix: o volume migrou para produtos de ROA maior ou menor. Margem: o spread dentro de cada produto mudou. É o que separa "vendemos mais Tesouro" de "cedemos taxa".</p>
    </div>`;
  }

  A.views.metas = {
    titulo: 'Metas',
    render() {
      const met = M.get(kpi);
      const fim = U.mes(A.dados.DATA_BASE);
      const meses = Object.keys(A.dados.metas[kpi]);
      const somaveis = met.tipo === 'fluxo' || met.tipo === 'saldo';
      const contrib = somaveis ? contribuicao(kpi) : {};
      const linhas = meses.map((ym) => {
        const meta = A.estado.meta(kpi, ym);
        const real = ym <= fim ? M.mensal(kpi, null, ym) : null;
        return { ym, meta, real, c: contrib[ym], editada: A.estado.meta(kpi, ym) !== A.dados.metas[kpi][ym] };
      });
      const passados = linhas.filter((l) => l.real != null);
      const acumMeta = U.soma(passados, (l) => l.meta), acumReal = U.soma(passados, (l) => l.real);
      const fmtVal = (v) => met.formato(v);
      const unidade = kpi === 'clientes' ? '' : kpi === 'roa' ? 'bps' : 'mi';
      const paraCampo = (v) => (kpi === 'clientes' ? v : kpi === 'roa' ? U.num(v, 1) : U.num(v / 1e6, 2));

      return `
      <header class="cabecalho">
        <div>
          <h1>Metas mensais</h1>
          <p class="sub">Defina a meta de cada mês. A plataforma compara com a base e mostra quanto do resultado veio de iniciativas com efeito comprovado.</p>
        </div>
        ${C.abas('kpi', KPIS.map((k) => [k, M.get(k).curto]), kpi, 'Métrica')}
      </header>

      <section class="faixa-numeros tres" aria-label="Resumo do ano">
        <div><span class="rotulo">${somaveis ? 'Realizado no ano' : `${met.tipo === 'taxa' ? 'ROA' : 'Posição'} em ${U.MESES_LONGOS[+fim.slice(5) - 1]}`}</span><strong class="numero">${fmtVal(somaveis ? acumReal : passados[passados.length - 1].real)}</strong></div>
        <div><span class="rotulo">${somaveis ? 'Meta acumulada' : 'Meta do mês'}</span><strong class="numero">${fmtVal(somaveis ? acumMeta : passados[passados.length - 1].meta)}</strong></div>
        <div><span class="rotulo">Atingimento</span><strong class="numero ${(somaveis ? acumReal >= acumMeta : passados[passados.length - 1].real >= passados[passados.length - 1].meta) ? 'ganho' : 'perda'}">${
          met.tipo === 'saldo' ? fmtVal(acumReal - acumMeta) : U.pct((somaveis ? acumReal / acumMeta : passados[passados.length - 1].real / passados[passados.length - 1].meta) - 1)}</strong>
          <span class="nota">${met.tipo === 'saldo' ? 'acima ou abaixo da meta' : 'em relação à meta'}</span></div>
      </section>

      <section class="painel-bloco">
        <div class="bloco-topo"><h2>${U.esc(met.nome)} contra a meta</h2><p class="legenda"><span class="leg-meta"></span>Meta</p></div>
        <div id="g-metas"></div>
      </section>

      <section class="painel-bloco">
        <div class="bloco-topo"><h2>Mês a mês</h2>${A.estado.temAlteracoes() ? '' : ''}</div>
        <form id="form-metas">
        <div class="rolagem-leve"><table class="tabela tabela-metas">
          <thead><tr><th>Mês</th><th class="n">Meta</th><th class="n">Realizado</th><th class="n">Diferença</th>${somaveis ? '<th class="n">Veio de iniciativas</th><th>Iniciativas</th>' : ''}</tr></thead>
          <tbody>${linhas.map((l) => {
            const dif = l.real != null ? l.real - l.meta : null;
            return `<tr>
              <th scope="row">${U.esc(U.nomeMes(l.ym))}</th>
              <td class="n"><label class="sr" for="meta-${l.ym}">Meta de ${U.esc(U.nomeMes(l.ym))}</label>
                <input id="meta-${l.ym}" class="entrada-meta ${l.editada ? 'editada' : ''}" name="${l.ym}" inputmode="decimal" value="${paraCampo(l.meta)}"> <small>${unidade}</small></td>
              <td class="n">${l.real != null ? fmtVal(l.real) : '<span class="vazio">a realizar</span>'}</td>
              <td class="n ${dif == null ? '' : dif >= 0 ? 'ganho' : 'perda'}">${dif == null ? '' : (dif >= 0 ? '+' : '') + fmtVal(dif)}</td>
              ${somaveis ? `<td class="n">${l.c ? `<span class="marca">${fmtVal(l.c.valor)}</span>` : ''}</td>
              <td>${l.c ? [...l.c.ids].map((id) => `<a class="chip-link" href="#/iniciativa/${id}">${id}</a>`).join(' ') : ''}</td>` : ''}
            </tr>`;
          }).join('')}</tbody>
        </table></div>
        <div class="acoes"><button class="botao" type="submit">Salvar metas</button><button class="botao-link" type="button" data-acao="padrao">Voltar às metas padrão</button></div>
        </form>
        ${kpi === 'roa' ? pontesRoa() : ''}
        ${somaveis ? '<p class="explica">"Veio de iniciativas" soma o efeito medido das iniciativas com resultado positivo, dividido igualmente pelas semanas da janela de cada uma.</p>' : ''}
      </section>`;
    },

    montar(raiz) {
      const met = M.get(kpi);
      const fim = U.mes(A.dados.DATA_BASE);
      A.graficos.barrasMeta(raiz.querySelector('#g-metas'),
        Object.keys(A.dados.metas[kpi]).filter((ym) => ym <= fim).map((ym) => ({ ym, valor: M.mensal(kpi, null, ym), meta: A.estado.meta(kpi, ym) })), met.formato);
      raiz.addEventListener('click', (ev) => {
        const a = ev.target.closest('[data-aba="kpi"]');
        if (a) { kpi = a.dataset.valor; A.app.renderizar(); return; }
        const b = ev.target.closest('[data-acao="padrao"]');
        if (b) { Object.keys(A.dados.metas[kpi]).forEach((ym) => A.estado.definirMeta(kpi, ym, null)); A.app.renderizar('Metas padrão restauradas'); }
      });
      raiz.querySelector('#form-metas').addEventListener('submit', (ev) => {
        ev.preventDefault();
        let erros = 0;
        new FormData(ev.target).forEach((v, ym) => {
          const n = parseFloat(String(v).replace(/\./g, '').replace(',', '.').replace('−', '-'));
          if (!isFinite(n)) { erros++; return; }
          const valor = kpi === 'clientes' ? Math.round(n) : kpi === 'roa' ? Math.round(n * 10) / 10 : Math.round(n * 1e6);
          A.estado.definirMeta(kpi, ym, valor === A.dados.metas[kpi][ym] ? null : valor);
        });
        A.app.renderizar(erros ? `Metas salvas; ${erros} valor(es) inválido(s) ignorado(s)` : 'Metas salvas');
      });
    },
  };
})(window.Alavanca);
