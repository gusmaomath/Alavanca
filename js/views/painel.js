/* Painel: metas do mês, evolução semanal com as janelas das iniciativas e resultado do programa */
(function (A) {
  'use strict';
  const U = A.util, C = A.comp;
  const KPIS = ['receita', 'captacao', 'roa', 'custodia', 'clientes'];
  let metricaAtual = 'receita';

  function meses() {
    const fim = U.mes(A.dados.DATA_BASE);
    return Object.keys(A.dados.metas.receita).filter((ym) => ym <= fim);
  }

  function serieMensal(id) {
    return meses().map((ym) => ({ ym, valor: A.metricas.mensal(id, null, ym), meta: A.estado.meta(id, ym) }));
  }

  function programa() {
    const inis = A.estado.iniciativas();
    const leituras = inis.map((ini) => ({ ini, r: A.impacto.did(ini) })).filter((l) => l.r.status === 'ok');
    const finais = leituras.filter((l) => !l.r.parcial);
    const ganhos = finais.filter((l) => l.r.veredito === 'positivo');
    const impacto = (id) => U.soma(inis.map((i) => A.impacto.did(i, id)).filter((r) => r.status === 'ok' && r.veredito === 'positivo'), (r) => r.incremental);
    return { inis, leituras, finais, ganhos, receita: impacto('receita'), captacao: impacto('captacao') };
  }

  function tile(id) {
    const met = A.metricas.get(id);
    const s = serieMensal(id);
    const atual = s[s.length - 1];
    const mes = U.MESES_LONGOS[+atual.ym.slice(5) - 1];
    const rotulo = { receita: `Receita em ${mes}`, captacao: `Captação líquida em ${mes}`, roa: `ROA em ${mes}`, custodia: `Custódia no fim de ${mes}`, clientes: `Clientes ativos no fim de ${mes}` }[id];
    const bateu = atual.valor >= atual.meta;
    const desvio = met.tipo === 'saldo'
      ? `${atual.valor - atual.meta >= 0 ? '+' : ''}${met.formato(atual.valor - atual.meta)} vs meta`
      : `${U.pct(atual.valor / atual.meta - 1)} vs meta`;
    return `<a class="kpi" href="#/${id === 'custodia' || id === 'clientes' ? 'custodia' : 'metas'}">
      <span class="rotulo">${U.esc(rotulo)}</span>
      <strong class="numero">${U.esc(met.formato(atual.valor))}</strong>
      <span class="nota ${bateu ? 'ganho' : 'perda'}">${U.esc(desvio)} de ${U.esc(met.formato(atual.meta))}</span>
      <span class="kpi-spark ${bateu ? 'ganho' : 'perda'}">${A.graficos.sparkline(s.map((x) => x.valor))}</span>
    </a>`;
  }

  function resumoOkr() {
    const O = A.okr;
    const triId = Object.keys(O.TRIMESTRES).find((k) => { const e = O.decorrido(O.TRIMESTRES[k]); return e > 0 && e < 1; });
    if (!triId) return '';
    const tri = O.TRIMESTRES[triId];
    const objs = O.lista().filter((o) => o.trimestre === triId).map((o) => ({ o, krs: o.krs.map((k) => O.avaliar(k, o)) }));
    return `<section class="painel-bloco">
      <div class="bloco-topo"><h2>OKRs do ${U.esc(tri.nome)}</h2><a class="botao-link" href="#/okrs">Abrir OKRs</a></div>
      <p class="explica topo0">${U.pct(O.decorrido(tri), 0, false)} do trimestre decorrido. Cada traço é um resultado-chave, na cor do ritmo.</p>
      <ul class="okr-resumo">${objs.map(({ o, krs }) => `<li>
        <a href="#/okrs"><b>${U.esc(o.titulo)}</b><span>${U.esc(o.dono)}</span></a>
        <span class="okr-krs">${krs.map((k) => `<span class="okr-kr ${O.STATUS[k.status].classe.replace('v-', 'b-')}" title="${U.esc(`${k.id}: ${k.texto}, ${O.STATUS[k.status].texto}`)}" style="--p:${Math.max(0.04, Math.min(1, k.progresso || 0))}"><span class="sr">${U.esc(`${k.texto}: ${O.STATUS[k.status].texto}`)}</span></span>`).join('')}</span>
      </li>`).join('')}</ul>
    </section>`;
  }

  A.views.painel = {
    titulo: 'Painel',
    render() {
      const p = programa();
      const met = A.metricas.get(metricaAtual);
      const acerto = p.finais.length ? p.ganhos.length / p.finais.length : 0;
      const recentes = p.leituras.slice().sort((a, b) => (b.ini.inicio > a.ini.inicio ? 1 : -1)).slice(0, 5);
      const barras = p.inis.map((i) => ({ ini: i, r: A.impacto.did(i, 'receita') })).filter((x) => x.r.status === 'ok');
      const maxInc = Math.max(1, ...barras.map((b) => Math.abs(b.r.incremental)));

      return `
      <header class="cabecalho">
        <div>
          <h1>Painel da mesa</h1>
          <p class="sub">Renda fixa, dados fictícios até ${U.data(A.dados.DATA_BASE)}.</p>
        </div>
        <a class="botao" href="#/nova">Nova iniciativa</a>
      </header>

      <section class="faixa-numeros cinco" aria-label="Metas do mês">${KPIS.map(tile).join('')}</section>

      ${resumoOkr()}

      <section class="painel-bloco">
        <div class="bloco-topo">
          <h2>${U.esc(met.nome)} por semana</h2>
          ${C.abas('metrica', KPIS.map((k) => [k, A.metricas.get(k).curto]), metricaAtual, 'Métrica do gráfico')}
        </div>
        <p class="legenda"><span class="leg-faixa"></span>Período em que cada iniciativa esteve ativa</p>
        <div id="g-semanal" class="area-grafico"></div>
      </section>

      <div class="duas-colunas">
        <section class="painel-bloco">
          <div class="bloco-topo">
            <h2>${U.esc(met.curto)} mês a mês contra a meta</h2>
            <a class="botao-link" href="#/metas">Editar metas</a>
          </div>
          <p class="legenda"><span class="leg-meta"></span>Meta do mês</p>
          <div id="g-meses"></div>
        </section>

        <section class="painel-bloco">
          <div class="bloco-topo"><h2>Programa de iniciativas</h2><a class="botao-link" href="#/aprendizados">Ver aprendizados</a></div>
          <div class="programa">
            <div><span class="rotulo">Receita incremental medida</span><strong class="numero"><span class="marca">${U.brlCompacto(p.receita)}</span></strong></div>
            <div><span class="rotulo">Captação incremental medida</span><strong class="numero">${U.brlCompacto(p.captacao)}</strong></div>
            <div><span class="rotulo">Taxa de acerto</span><strong class="numero">${U.pct(acerto, 0, false)}</strong><span class="nota">${p.ganhos.length} de ${p.finais.length} leituras finais positivas</span></div>
          </div>
          <h3 class="sub-bloco">Efeito em receita por iniciativa</h3>
          <ul class="barras-h">
            ${barras.map(({ ini, r }) => `<li><a href="#/iniciativa/${ini.id}">
              <span class="bh-id">${ini.id}</span>
              <span class="bh-trilho"><span class="bh-barra ${r.veredito === 'positivo' ? 'pos' : r.veredito === 'negativo' ? 'neg' : 'neutra'} ${r.incremental < 0 ? 'esq' : ''}" style="width:${(Math.abs(r.incremental) / maxInc) * 50}%"></span></span>
              <span class="bh-valor">${U.esc(A.impacto.formatarIncremental(r))}</span></a></li>`).join('')}
          </ul>
          <p class="explica">Cinza: efeito que não se distingue do ruído. Só as barras verdes entram na soma.</p>
          <h3 class="sub-bloco">Leituras recentes</h3>
          <ul class="leituras">
            ${recentes.map(({ ini, r }) => `
              <li><a href="#/iniciativa/${ini.id}">
                <span class="leitura-id">${ini.id}</span>
                <span class="leitura-titulo">${U.esc(ini.titulo)}<small>${U.esc(A.metricas.get(r.metrica).nome)}</small></span>
                <span class="leitura-dados">${C.veredito(r)}<b class="${r.efeito >= 0 ? 'ganho' : 'perda'}">${U.esc(A.impacto.formatarEfeito(r))}</b></span>
              </a></li>`).join('')}
          </ul>
        </section>
      </div>`;
    },

    montar(raiz) {
      const met = A.metricas.get(metricaAtual);
      const sem = A.metricas.semanas('2026-01-05', A.impacto.ultimaSemanaCompleta());
      const valores = A.metricas.serie(metricaAtual, null, sem);
      const inis = A.estado.iniciativas().filter((i) => i.inicio <= A.dados.DATA_BASE);
      A.graficos.linhas(raiz.querySelector('#g-semanal'), {
        rotulo: `${met.nome} semanal da mesa em 2026`,
        series: [{ nome: met.curto, cor: 'var(--tinta)', pontos: sem.map((s, i) => ({ x: s, y: valores[i] })) }],
        faixas: inis.map((i) => ({ de: i.inicio, ate: i.fim, rotulo: i.id })),
        referencia: met.tipo === 'saldo' ? 0 : null,
        yMin: met.tipo === 'fluxo' ? 0 : null,
        formatoY: (v) => met.formato(v).replace('R$ ', ''),
        formatoDica: met.formato,
        altura: 280,
      });
      A.graficos.barrasMeta(raiz.querySelector('#g-meses'), serieMensal(metricaAtual), met.formato);
      raiz.addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-aba="metrica"]');
        if (!b) return;
        metricaAtual = b.dataset.valor;
        A.app.renderizar();
      });
    },
  };
})(window.Alavanca);
