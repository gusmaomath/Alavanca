/* Ficha da iniciativa: Plan, Do, Check e Act em uma página */
(function (A) {
  'use strict';
  const U = A.util, C = A.comp;

  function blocoPlan(ini, gate) {
    const acao = ini.etapa === 'plan'
      ? `<div class="acoes">
          <button class="botao" data-acao="avancar" data-para="do" ${gate.ok ? '' : 'disabled aria-describedby="gate-aviso"'}>Começar execução</button>
          ${gate.ok ? '' : '<p id="gate-aviso" class="aviso">Complete os itens pendentes para liberar a execução.</p>'}
        </div>` : '';
    return `<section class="etapa-bloco" id="plan">
      <h2>Plan</h2>
      <div class="duas-colunas estreito">
        <div>
          <div class="recortes">
            <div class="recorte"><span class="rotulo">Escopo tratado</span><p>${C.escopo(ini.escopo)}</p></div>
            <div class="recorte controle"><span class="rotulo">Grupo de controle</span><p>${C.escopo(ini.controle)}</p></div>
          </div>
          <p class="explica">O controle deve sofrer o mesmo mercado que o escopo, mas não receber a ação. A diferença entre os dois é o efeito da iniciativa.</p>
        </div>
        <div>
          <span class="rotulo">Checklist para executar</span>
          ${C.gate(gate)}
          ${acao}
        </div>
      </div>
    </section>`;
  }

  function blocoDo(ini) {
    const pode = ini.etapa !== 'plan';
    return `<section class="etapa-bloco" id="do">
      <h2>Do</h2>
      ${ini.execucao?.length ? `<ol class="linha-tempo">${ini.execucao.map((e) => `<li><time datetime="${e.data}">${U.data(e.data)}</time><p>${U.esc(e.texto)}</p></li>`).join('')}</ol>`
        : '<p class="vazio">Nada registrado ainda. Registre aqui o que de fato foi aplicado e quando: é isso que o Check vai medir.</p>'}
      ${pode ? `<form class="registro" data-acao="registrar">
          <label for="registro-texto">Registrar o que foi feito</label>
          <div class="linha-form"><input id="registro-texto" name="texto" required maxlength="240" placeholder="Ex.: nova taxa publicada no app às 10h">
          <button class="botao secundario" type="submit">Registrar</button></div>
        </form>` : ''}
      ${ini.etapa === 'do' ? '<div class="acoes"><button class="botao" data-acao="avancar" data-para="check">Ir para a medição</button></div>' : ''}
    </section>`;
  }

  function blocoCheck(ini, r, dec) {
    if (r.status !== 'ok') {
      return `<section class="etapa-bloco" id="check"><h2>Check</h2><p class="vazio">${U.esc(C.statusLeitura(r))}</p></section>`;
    }
    const kpiOk = ini.kpi === 'receita' || !ini.kpi;
    const metaTxt = ini.efeitoMinimo != null
      ? (r.atingiuMeta ? `Passou do efeito mínimo de ${U.pct(ini.efeitoMinimo, 0, false)}.` : `Não comprovou o efeito mínimo de ${U.pct(ini.efeitoMinimo, 0, false)}.`)
      : '';
    return `<section class="etapa-bloco" id="check">
      <h2>Check</h2>
      ${r.parcial ? `<p class="aviso">Leitura parcial: a janela vai até ${U.data(ini.fim)} e os dados param em ${U.data(A.dados.DATA_BASE)}.</p>` : ''}
      <div class="resultado">
        <p class="resultado-frase">A receita do escopo ficou <span class="marca">${U.pct(r.efeito)}</span> em relação ao que o controle indicava, o equivalente a <b>${U.brlCompacto(r.incremental)}</b> na janela.</p>
        <p class="resultado-detalhe">${C.veredito(r)} <span>${C.pctIC(r)}</span> <span>${U.esc(metaTxt)}</span></p>
        ${kpiOk ? '' : `<p class="aviso">O KPI desta iniciativa é ${U.esc(A.dados.KPIS[ini.kpi])}; o MVP mede receita.</p>`}
      </div>

      <div class="painel-bloco">
        <div class="bloco-topo">
          <h3>Tratado contra controle</h3>
          <p class="legenda"><span class="leg-linha"></span>Escopo <span class="leg-linha tracejada"></span>Controle <span class="leg-faixa"></span>Janela da iniciativa</p>
        </div>
        <p class="explica">Receita semanal em índice (média das ${r.semPre} semanas antes do início = 100).</p>
        <div id="g-did" class="area-grafico"></div>
        <div class="rolagem-leve"><table class="tabela compacta">
          <caption class="sr">Receita média semanal antes e depois do início</caption>
          <thead><tr><th></th><th>Antes</th><th>Depois</th><th>Variação</th></tr></thead>
          <tbody>
            <tr><th scope="row">Escopo</th><td>${U.brl(r.medias.mT0)}</td><td>${U.brl(r.medias.mT1)}</td><td class="${r.variacaoTratado >= 0 ? 'ganho' : 'perda'}">${U.pct(r.variacaoTratado)}</td></tr>
            <tr><th scope="row">Controle</th><td>${U.brl(r.medias.mC0)}</td><td>${U.brl(r.medias.mC1)}</td><td class="${r.variacaoControle >= 0 ? 'ganho' : 'perda'}">${U.pct(r.variacaoControle)}</td></tr>
          </tbody>
        </table></div>
      </div>

      ${dec.status === 'ok' ? `<div class="painel-bloco">
        <div class="bloco-topo"><h3>De onde veio a variação</h3></div>
        <p class="explica">Perímetro: ${C.escopo(dec.perimetro)}, todos os produtos. Receita média semanal antes e depois, sem ajuste de mercado. Leia junto com o gráfico acima.</p>
        <div class="duas-colunas estreito">
          <div id="g-cascata"></div>
          <div>
            <div class="rolagem-leve"><table class="tabela compacta">
              <caption>Receita semanal por produto no perímetro</caption>
              <thead><tr><th>Produto</th><th>Antes</th><th>Depois</th><th>Variação</th></tr></thead>
              <tbody>${dec.linhas.map((l) => `<tr class="${l.alvo ? 'alvo' : ''}">
                <th scope="row">${U.esc(A.dados.PRODUTOS[l.produto].nome)}${l.alvo ? ' <small>alvo</small>' : ''}</th>
                <td>${U.brlCompacto(l.r0)}</td><td>${U.brlCompacto(l.r1)}</td>
                <td class="${l.var >= 0 ? 'ganho' : 'perda'}">${U.pct(l.var, 0)}</td></tr>`).join('')}</tbody>
            </table></div>
            <p class="explica">Produtos fora do alvo que caíram junto com a alta do alvo são sinal de canibalização.</p>
          </div>
        </div>
      </div>` : ''}
    </section>`;
  }

  function blocoAct(ini, r) {
    if (ini.decisao) {
      return `<section class="etapa-bloco" id="act"><h2>Act</h2>
        <div class="decisao decisao-${ini.decisao.tipo}">
          <span class="rotulo">Decisão em ${U.data(ini.decisao.data)}</span>
          <strong>${U.esc(A.estado.DECISOES[ini.decisao.tipo])}</strong>
          <p>${U.esc(ini.decisao.texto)}</p>
        </div>
        <button class="botao-link" data-acao="reabrir">Rever decisão</button>
      </section>`;
    }
    if (ini.etapa !== 'check' && ini.etapa !== 'act') {
      return '<section class="etapa-bloco" id="act"><h2>Act</h2><p class="vazio">A decisão fica disponível depois da medição.</p></section>';
    }
    const sugestao = r.status !== 'ok' ? '' : r.atingiuMeta ? 'escalar' : r.veredito === 'negativo' ? 'encerrar' : 'ajustar';
    return `<section class="etapa-bloco" id="act"><h2>Act</h2>
      <form class="form-decisao" data-acao="decidir">
        <fieldset>
          <legend>O que fazer com esta iniciativa?</legend>
          <div class="opcoes">${Object.entries(A.estado.DECISOES).map(([k, v]) => `
            <label class="opcao"><input type="radio" name="tipo" value="${k}" ${k === sugestao ? 'checked' : ''} required> ${v}${k === sugestao ? ' <small>sugerido pela leitura</small>' : ''}</label>`).join('')}</div>
        </fieldset>
        <label for="decisao-texto">Justificativa e aprendizado</label>
        <textarea id="decisao-texto" name="texto" rows="3" required placeholder="O que a leitura mostrou e o que muda daqui para frente"></textarea>
        <div class="acoes"><button class="botao" type="submit">Registrar decisão</button></div>
      </form>
    </section>`;
  }

  A.views.ficha = {
    titulo: 'Iniciativa',
    render({ id }) {
      const todas = A.estado.iniciativas();
      const ini = todas.find((i) => i.id === id);
      if (!ini) return '<p class="vazio">Iniciativa não encontrada. <a href="#/iniciativas">Voltar para o quadro</a>.</p>';
      this.titulo = `${ini.id} ${ini.titulo}`;
      const gate = A.impacto.gate(ini, todas);
      const r = A.impacto.did(ini, A.dados.ops);
      const dec = A.impacto.decompor(ini, A.dados.ops);
      const origem = A.dados.swot.find((s) => s.id === ini.origem);

      return `
      <nav class="trilha"><a href="#/iniciativas">Iniciativas</a></nav>
      <header class="ficha-cabecalho">
        <p class="ficha-id">${ini.id} ${C.etapa(ini.etapa)}</p>
        <h1>${U.esc(ini.titulo)}</h1>
        <p class="hipotese">${U.esc(ini.hipotese || 'Hipótese ainda não escrita.')}</p>
        <dl class="fatos">
          <div><dt>Alavanca</dt><dd>${U.esc(A.dados.ALAVANCAS[ini.alavanca] || 'Não definida')}</dd></div>
          <div><dt>KPI</dt><dd>${U.esc(A.dados.KPIS[ini.kpi] || 'Não definido')}</dd></div>
          <div><dt>Janela</dt><dd>${ini.inicio && ini.fim ? U.janela(ini.inicio, ini.fim) : 'Não definida'}</dd></div>
          <div><dt>Efeito mínimo</dt><dd>${ini.efeitoMinimo != null ? U.pct(ini.efeitoMinimo, 0) : 'Não definido'}</dd></div>
          <div><dt>Responsável</dt><dd>${U.esc(ini.responsavel || 'Não definido')}</dd></div>
          <div><dt>Origem no SWOT</dt><dd>${origem ? `<a href="#/swot">${origem.id}</a> ${U.esc(origem.texto)}` : 'Nenhuma'}</dd></div>
        </dl>
      </header>
      ${C.stepper(ini.etapa)}
      ${blocoPlan(ini, gate)}
      ${blocoDo(ini)}
      ${blocoCheck(ini, r, dec)}
      ${blocoAct(ini, r)}`;
    },

    montar(raiz, { id }) {
      const ini = A.estado.iniciativa(id);
      if (!ini) return;
      const r = A.impacto.did(ini, A.dados.ops);
      const g = raiz.querySelector('#g-did');
      if (g && r.status === 'ok') {
        A.graficos.linhas(g, {
          rotulo: 'Índice de receita semanal do escopo e do controle',
          series: [
            { nome: 'Escopo', cor: 'var(--tinta)', espessura: 2.2, pontos: r.serie.map((s) => ({ x: s.x, y: s.tratado })) },
            { nome: 'Controle', cor: 'var(--controle)', tracejado: '5 4', pontos: r.serie.map((s) => ({ x: s.x, y: s.controle })) },
          ],
          faixas: [{ de: ini.inicio, ate: r.posFim, rotulo: ini.id }],
          referencia: 100,
          yMin: 0,
          formatoY: (v) => U.num(v),
          margemEsq: 44,
          altura: 250,
        });
      }
      const dec = A.impacto.decompor(ini, A.dados.ops);
      const gc = raiz.querySelector('#g-cascata');
      if (gc && dec.status === 'ok') {
        A.graficos.cascata(gc, [
          { rotulo: 'Antes', valor: dec.R0, tipo: 'total' },
          { rotulo: 'Volume', valor: dec.volume },
          { rotulo: 'Mix', valor: dec.mix },
          { rotulo: 'Spread', valor: dec.spread },
          { rotulo: 'Depois', valor: dec.R1, tipo: 'total' },
        ], U.brlCompacto);
      }

      raiz.addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-acao]');
        if (!b || b.tagName === 'FORM') return;
        if (b.dataset.acao === 'avancar') {
          A.estado.alterar(id, { etapa: b.dataset.para });
          A.app.renderizar(`${A.estado.ETAPAS.find((e) => e.id === b.dataset.para).nome} iniciado`);
        }
        if (b.dataset.acao === 'reabrir') {
          A.estado.alterar(id, { decisao: null, etapa: 'check' });
          A.app.renderizar('Decisão reaberta');
        }
      });
      raiz.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const f = ev.target;
        if (f.dataset.acao === 'registrar') {
          A.estado.registrarExecucao(id, f.texto.value.trim());
          A.app.renderizar('Registro adicionado');
        }
        if (f.dataset.acao === 'decidir') {
          A.estado.alterar(id, { etapa: 'act', decisao: { tipo: f.tipo.value, data: A.dados.DATA_BASE, texto: f.texto.value.trim() } });
          A.app.renderizar('Decisão registrada');
        }
      });
    },
  };
})(window.Alavanca);
