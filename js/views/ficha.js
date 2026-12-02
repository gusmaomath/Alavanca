/* Ficha da iniciativa: Plan, Do, Check e Act em uma página */
(function (A) {
  'use strict';
  const U = A.util, C = A.comp, I = A.impacto;
  let grafico = { id: null, metrica: null };
  let sugestoes = [];

  const fmtMinimo = (ini) => {
    if (ini.efeitoMinimo == null) return 'Não definido';
    return A.metricas.get(ini.kpi).tipo === 'saldo' ? `${U.pct(ini.efeitoMinimo, 0)} da custódia na janela` : U.pct(ini.efeitoMinimo, 0);
  };

  function fmtParametro(p, v) {
    if (v == null || v === '') return null;
    if (p.unidade === 'R$') return U.brlCompacto(+v);
    if (p.unidade === '%') return `${U.num(+v)}%`;
    return `${+v > 0 && p.id === 'delta' ? '+' : ''}${U.num(+v)} ${p.unidade}`;
  }

  function parametrosTexto(ini) {
    const defs = A.dados.PARAMETROS[ini.alavanca] || [];
    const partes = defs.map((p) => { const v = fmtParametro(p, ini.parametros?.[p.id]); return v ? `${U.esc(p.nome)}: <b>${U.esc(v)}</b>` : null; }).filter(Boolean);
    return partes.length ? partes.join('<br>') : 'Nenhum';
  }

  function krsTexto(ini) {
    const krs = A.okr.todosKrs().filter((k) => (ini.krs || []).includes(k.id));
    if (!krs.length) return '<span class="vazio">Não ligada a nenhum resultado-chave.</span> <a class="botao-link" href="#/okrs">Ver OKRs</a>';
    return krs.map((k) => {
      const a = A.okr.avaliar(k, k.objetivo);
      const st = A.okr.STATUS[a.status];
      return `<a href="#/okrs" class="kr-chip"><b>${U.esc(k.id)}</b> ${U.esc(k.texto)} <span class="veredito ${st.classe}">${st.texto}</span></a>`;
    }).join('');
  }

  /* leituras específicas da alavanca: ROA alvo e retorno da campanha */
  function leituraAlavanca(ini) {
    const out = [];
    const par = ini.parametros || {};
    if (par.alvo != null && ini.alavanca === 'roa') {
      const r = I.did(ini, 'roa');
      if (r.status === 'ok') {
        const ok = r.medias.mT1 >= par.alvo;
        out.push(`<li><b>ROA do escopo na janela:</b> ${U.num(r.medias.mT1, 1)} bps, contra alvo de ${U.num(par.alvo, 1)} bps e ${U.num(r.medias.mT0, 1)} bps antes. <span class="veredito ${ok ? 'v-ganho' : 'v-alerta'}">${ok ? 'Alvo alcançado' : 'Abaixo do alvo'}</span></li>`);
      }
    }
    if (par.piso != null) {
      const ops = A.dados.ops.filter((o) => o.data >= ini.inicio && o.data <= ini.fim && I.casa(o, ini.escopo));
      if (ops.length) {
        const abaixo = ops.filter((o) => o.spread < par.piso).length;
        out.push(`<li><b>Aderência ao piso de ${U.num(par.piso)} bps:</b> ${U.pct(1 - abaixo / ops.length, 1, false)} das ${U.num(ops.length)} boletas do escopo ficaram no piso ou acima.</li>`);
      }
    }
    if (par.custo) {
      const r = I.did(ini, 'receita');
      if (r.status === 'ok') {
        const roi = r.incremental / par.custo;
        out.push(`<li><b>Retorno da campanha:</b> ${U.brlCompacto(r.incremental)} de receita incremental para ${U.brlCompacto(par.custo)} de custo, ${U.num(roi, 2)} real de receita por real investido. <span class="veredito ${roi >= 1 ? 'v-ganho' : 'v-alerta'}">${roi >= 1 ? 'Se pagou' : 'Não se pagou na janela'}</span></li>`);
      }
    }
    if (par.delta != null && ini.alavanca === 'spread') {
      const v = I.did(ini, 'volume'), r = I.did(ini, 'roa');
      if (v.status === 'ok' && r.status === 'ok' && r.efeito < 0) {
        out.push(`<li><b>Elasticidade estimada:</b> o ROA do escopo variou ${U.pct(r.efeito)} e o volume ${U.pct(v.efeito)} contra o controle: ${U.num(v.efeito / Math.abs(r.efeito), 1)}% de volume para cada 1% de margem cedida.</li>`);
      }
    }
    return out.length ? `<div class="painel-bloco"><div class="bloco-topo"><h3>Leitura da alavanca</h3></div><ul class="leitura-alavanca">${out.join('')}</ul></div>` : '';
  }

  function blocoPlan(ini, gate, todas) {
    const p = I.poder(ini);
    sugestoes = ini.etapa === 'plan' ? I.sugerirControle(ini, todas) : [];
    const acao = ini.etapa === 'plan'
      ? `<div class="acoes">
          <button class="botao" data-acao="avancar" data-para="do" ${gate.ok ? '' : 'disabled aria-describedby="gate-aviso"'}>Começar execução</button>
          ${gate.ok ? '' : '<p id="gate-aviso" class="aviso">Complete os itens obrigatórios para liberar a execução.</p>'}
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
          ${p ? `<div class="poder">
            <span class="rotulo">Poder da leitura em ${U.esc(A.metricas.get(ini.kpi).nome.toLowerCase())}</span>
            <p>Com <b>${p.semanas} semanas</b>, a menor variação que a leitura consegue separar do ruído é <b>${U.esc(I.fmtMde(p))}</b>${ini.efeitoMinimo ? (p.suficiente ? ', abaixo do efeito mínimo.' : `, acima do efeito mínimo de ${U.esc(fmtMinimo(ini))}. ${p.necessarias ? `Seriam necessárias ${p.necessarias} semanas, ou um recorte maior.` : 'Nem 52 semanas bastariam: amplie o escopo ou o controle.'}`) : '.'}</p>
            <p class="explica">Calculado com até 26 semanas de histórico do escopo e do controle, para 80% de chance de detectar o efeito com 95% de confiança. Correlação histórica entre os dois: ${U.num(p.corr, 2)}.</p>
          </div>` : ''}
          ${sugestoes.length ? `<div class="sugestoes">
            <span class="rotulo">Controles sugeridos pelo histórico</span>
            <p class="explica topo0">Recortes com o mesmo produto em outro segmento, canal ou prazo, ordenados pelo menor efeito detectável. Trocar o produto não entra: no mesmo público, outro produto costuma ser substituto.</p>
            <ol>${sugestoes.map((s, i) => `<li><span><b>${U.esc(s.descricao)}</b><small>MDE ${U.esc(I.fmtMde(s.poder))}, ${U.num(s.n, 0)} boletas por semana</small></span>
              <button class="botao secundario pequeno" data-acao="usar-controle" data-indice="${i}">Usar</button></li>`).join('')}</ol>
          </div>` : ''}
        </div>
        <div>
          <span class="rotulo">Checklist para executar</span>
          ${C.gate(gate)}
          <span class="rotulo espaco">Métricas de proteção</span>
          ${(ini.guardrails || []).length ? `<ul class="protecoes">${ini.guardrails.map((g) => `<li><b>${U.esc(A.metricas.get(g.metrica).nome)}</b> ${A.metricas.get(g.metrica).tipo === 'saldo' ? 'não pode piorar' : `não pode cair mais de ${U.pct(g.queda, 0, false)}`}</li>`).join('')}</ul>` : '<p class="vazio">Nenhuma definida.</p>'}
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

  function scorecardHTML(linhas) {
    const ok = linhas.filter((l) => l.r.status === 'ok');
    const escala = Math.min(1, Math.max(0.1, ...ok.flatMap((l) => [Math.abs(l.r.ic[0]), Math.abs(l.r.ic[1])]))) * 1.05;
    const papel = { principal: 'Principal', protecao: 'Proteção', monitorada: 'Monitorada' };
    return `<div class="rolagem-leve"><table class="tabela scorecard">
      <caption>Todas as métricas do recorte, contra o controle</caption>
      <thead><tr><th>Métrica</th><th>Papel</th><th class="n">Efeito</th><th>Intervalo de 95%</th><th class="n">Equivale a</th><th>Situação</th></tr></thead>
      <tbody>${linhas.map((l) => {
        const g = l.guardrail ? I.guardrails({ ...grafico.ini, guardrails: [l.guardrail] })[0] : null;
        return `<tr class="papel-${l.papel}">
          <th scope="row">${U.esc(l.metrica.nome)}</th>
          <td>${papel[l.papel]}${g ? `<small>${l.metrica.tipo === 'saldo' ? 'não pode piorar' : `limite −${U.pct(g.queda, 0, false)}`}</small>` : ''}</td>
          <td class="n ${l.r.efeito >= 0 ? 'ganho' : 'perda'}">${l.r.status === 'ok' ? U.esc(I.formatarEfeito(l.r)) : '—'}</td>
          <td>${C.intervalo(l.r, escala, g ? g.queda : null)}</td>
          <td class="n">${l.r.status === 'ok' ? U.esc(I.formatarIncremental(l.r)) : '—'}</td>
          <td>${g ? C.guarda(g.status) : C.veredito(l.r)}</td>
        </tr>`;
      }).join('')}</tbody>
    </table></div>
    <p class="explica">Ponto: efeito estimado. Barra: intervalo de 95%. Linha vertical: zero. Traço vermelho: limite da métrica de proteção.</p>`;
  }

  function blocoCheck(ini, r, dec, todas) {
    if (r.status !== 'ok') {
      return `<section class="etapa-bloco" id="check"><h2>Check</h2><p class="vazio">${U.esc(C.statusLeitura(r))}</p></section>`;
    }
    const met = A.metricas.get(r.metrica);
    const metaTxt = ini.efeitoMinimo != null
      ? (r.atingiuMeta ? `Passou do efeito mínimo de ${fmtMinimo(ini)}.` : `Não comprovou o efeito mínimo de ${fmtMinimo(ini)}.`)
      : '';
    const gs = I.guardrails(ini);
    const rompidos = gs.filter((g) => g.status === 'violado');
    const atual = grafico.id === ini.id && grafico.metrica ? grafico.metrica : r.metrica;
    const rg = I.did(ini, atual);
    const mg = A.metricas.get(atual);
    return `<section class="etapa-bloco" id="check">
      <h2>Check</h2>
      ${r.parcial ? `<p class="aviso">Leitura parcial: a janela vai até ${U.data(ini.fim)} e os dados param em ${U.data(A.dados.DATA_BASE)}. A estimativa aparece, mas o resultado só é declarado no fim da janela, para ninguém decidir com base numa espiada no meio do teste.</p>` : ''}
      <div class="resultado">
        <p class="resultado-frase">Efeito em ${U.esc(met.nome.toLowerCase())}: <span class="marca">${U.esc(I.formatarEfeito(r))}</span> em relação ao que o controle indicava, o equivalente a <b>${U.esc(I.formatarIncremental(r))}</b> ${met.tipo === 'fluxo' || met.tipo === 'saldo' ? 'na janela' : 'em média por semana'}.</p>
        <p class="resultado-detalhe">${C.veredito(r)} <span>${C.pctIC(r)}</span> <span>${U.esc(metaTxt)}</span>
          ${rompidos.length ? `<span class="perda">Proteção rompida: ${U.esc(rompidos.map((g) => A.metricas.get(g.metrica).nome).join(', '))}.</span>` : gs.length ? '<span>Métricas de proteção dentro do limite.</span>' : ''}</p>
      </div>

      ${leituraAlavanca(ini)}

      <div class="painel-bloco">
        <div class="bloco-topo"><h3>Scorecard</h3></div>
        ${scorecardHTML(I.scorecard(ini))}
      </div>

      <div class="duas-colunas estreito">
        <div class="painel-bloco">
          <div class="bloco-topo"><h3>Saúde da leitura</h3></div>
          ${C.saude(I.saude(ini, todas))}
        </div>
        <div class="painel-bloco">
          <div class="bloco-topo"><h3>Como ler</h3></div>
          <p class="explica topo0">O efeito compara a variação do escopo com a do controle no mesmo período. Se o mercado inteiro subiu, o controle desconta. O intervalo sai de um bootstrap das semanas: quando ele cruza o zero, o resultado não se distingue do ruído.</p>
          <p class="explica">Captação líquida é medida em % da custódia do recorte antes do início, somada na janela, porque pode ser negativa.</p>
        </div>
      </div>

      <div class="painel-bloco">
        <div class="bloco-topo">
          <h3>Escopo contra controle</h3>
          ${C.abas('grafico', A.metricas.LISTA.map((m) => [m.id, m.curto]), atual, 'Métrica do gráfico')}
        </div>
        <p class="legenda"><span class="leg-linha"></span>Escopo <span class="leg-linha tracejada"></span>Controle <span class="leg-faixa"></span>Janela da iniciativa</p>
        <p class="explica">${mg.tipo === 'saldo' ? `${U.esc(mg.nome)} semanal em % da custódia do recorte antes do início.` : `${U.esc(mg.nome)} semanal em índice (média das ${rg.semPre} semanas antes do início = 100).`}</p>
        <div id="g-did" class="area-grafico"></div>
        ${rg.status === 'ok' && mg.tipo !== 'saldo' ? `<div class="rolagem-leve"><table class="tabela compacta">
          <caption class="sr">Média semanal antes e depois do início</caption>
          <thead><tr><th></th><th>Antes</th><th>Depois</th><th>Variação</th></tr></thead>
          <tbody>
            <tr><th scope="row">Escopo</th><td>${U.esc(mg.formato(rg.medias.mT0))}</td><td>${U.esc(mg.formato(rg.medias.mT1))}</td><td class="${rg.variacaoTratado >= 0 ? 'ganho' : 'perda'}">${U.pct(rg.variacaoTratado)}</td></tr>
            <tr><th scope="row">Controle</th><td>${U.esc(mg.formato(rg.medias.mC0))}</td><td>${U.esc(mg.formato(rg.medias.mC1))}</td><td class="${rg.variacaoControle >= 0 ? 'ganho' : 'perda'}">${U.pct(rg.variacaoControle)}</td></tr>
          </tbody>
        </table></div>` : ''}
      </div>

      ${dec.status === 'ok' ? `<div class="painel-bloco">
        <div class="bloco-topo"><h3>De onde veio a variação da receita</h3></div>
        <p class="explica">Perímetro: ${C.escopo(dec.perimetro)}, todos os produtos. Receita média semanal antes e depois, sem ajuste de mercado. Leia junto com o scorecard.</p>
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
    const rompida = I.guardrails(ini).some((g) => g.status === 'violado');
    const sugestao = r.status !== 'ok' ? '' : r.veredito === 'negativo' ? 'encerrar' : rompida ? 'ajustar' : r.atingiuMeta ? 'escalar' : 'ajustar';
    return `<section class="etapa-bloco" id="act"><h2>Act</h2>
      <form class="form-decisao" data-acao="decidir">
        <fieldset>
          <legend>O que fazer com esta iniciativa?</legend>
          <div class="opcoes">${Object.entries(A.estado.DECISOES).map(([k, v]) => `
            <label class="opcao"><input type="radio" name="tipo" value="${k}" ${k === sugestao ? 'checked' : ''} required> ${v}${k === sugestao ? ` <small>sugerido pela leitura${rompida && k === 'ajustar' ? ': há proteção rompida' : ''}</small>` : ''}</label>`).join('')}</div>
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
      if (grafico.id !== id) grafico = { id, metrica: null };
      grafico.ini = ini;
      this.titulo = `${ini.id} ${ini.titulo}`;
      const gate = I.gate(ini, todas);
      const r = I.did(ini);
      const dec = I.decompor(ini);
      const origem = A.dados.swot.find((s) => s.id === ini.origem);

      return `
      <nav class="trilha"><a href="#/iniciativas">Iniciativas</a></nav>
      <header class="ficha-cabecalho">
        <p class="ficha-id">${ini.id} ${C.etapa(ini.etapa)}</p>
        <h1>${U.esc(ini.titulo)}</h1>
        <p class="hipotese">${U.esc(ini.hipotese || 'Hipótese ainda não escrita.')}</p>
        <dl class="fatos">
          <div><dt>Alavanca</dt><dd>${U.esc(A.dados.ALAVANCAS[ini.alavanca] || 'Não definida')}</dd></div>
          <div><dt>Métrica principal</dt><dd>${U.esc(A.metricas.get(ini.kpi).nome)}</dd></div>
          <div><dt>Janela</dt><dd>${ini.inicio && ini.fim ? U.janela(ini.inicio, ini.fim) : 'Não definida'}</dd></div>
          <div><dt>Efeito mínimo</dt><dd>${U.esc(fmtMinimo(ini))}</dd></div>
          <div><dt>Responsável</dt><dd>${U.esc(ini.responsavel || 'Não definido')}</dd></div>
          <div><dt>Origem no SWOT</dt><dd>${origem ? `<a href="#/swot">${origem.id}</a> ${U.esc(origem.texto)}` : 'Nenhuma'}</dd></div>
          <div class="fato-largo"><dt>Parâmetros da alavanca</dt><dd>${parametrosTexto(ini)}</dd></div>
          <div class="fato-largo"><dt>Resultados-chave</dt><dd>${krsTexto(ini)}</dd></div>
        </dl>
      </header>
      ${C.stepper(ini.etapa)}
      ${blocoPlan(ini, gate, todas)}
      ${blocoDo(ini)}
      ${blocoCheck(ini, r, dec, todas)}
      ${blocoAct(ini, r)}`;
    },

    montar(raiz, { id }) {
      const ini = A.estado.iniciativa(id);
      if (!ini) return;
      const atual = grafico.metrica || ini.kpi || 'receita';
      const r = I.did(ini, atual);
      const met = A.metricas.get(atual);
      const g = raiz.querySelector('#g-did');
      if (g && r.status === 'ok') {
        A.graficos.linhas(g, {
          rotulo: `${met.nome}: escopo e controle`,
          series: [
            { nome: 'Escopo', cor: 'var(--tinta)', espessura: 2.2, pontos: r.serie.map((s) => ({ x: s.x, y: s.tratado })) },
            { nome: 'Controle', cor: 'var(--controle)', tracejado: '5 4', pontos: r.serie.map((s) => ({ x: s.x, y: s.controle })) },
          ],
          faixas: [{ de: ini.inicio, ate: r.posFim, rotulo: ini.id }],
          referencia: met.tipo === 'saldo' ? 0 : 100,
          yMin: met.tipo === 'saldo' ? null : 0,
          formatoY: (v) => (met.tipo === 'saldo' ? `${U.num(v, 1)}%` : U.num(v)),
          margemEsq: 48,
          altura: 250,
        });
      } else if (g) {
        g.innerHTML = `<p class="vazio">${U.esc(C.statusLeitura(r))}</p>`;
      }
      const dec = I.decompor(ini);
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
        const aba = ev.target.closest('[data-aba="grafico"]');
        if (aba) { grafico.metrica = aba.dataset.valor; A.app.renderizar(); return; }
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
        if (b.dataset.acao === 'usar-controle') {
          const s = sugestoes[+b.dataset.indice];
          if (s) { A.estado.alterar(id, { controle: s.controle }); A.app.renderizar('Grupo de controle atualizado'); }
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
