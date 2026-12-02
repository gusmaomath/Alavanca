/* Custódia, captação líquida e clientes ativos, com filtro por segmento e canal */
(function (A) {
  'use strict';
  const U = A.util, M = A.metricas;
  let filtro = { segmento: '', canal: '' };

  const escopo = () => ({ produtos: [], prazos: [], segmentos: filtro.segmento ? [filtro.segmento] : [], canais: filtro.canal ? [filtro.canal] : [] });
  const esc = () => (filtro.segmento || filtro.canal ? escopo() : null);

  function meses() {
    const fim = U.mes(A.dados.DATA_BASE);
    return [...A.dados.fotosMes.keys()].filter((ym) => ym <= fim).sort();
  }

  function opcoes(lista, atual, vazio) {
    return `<option value="">${vazio}</option>${lista.map((v) => `<option value="${U.esc(v)}" ${v === atual ? 'selected' : ''}>${U.esc(v)}</option>`).join('')}`;
  }

  A.views.custodia = {
    titulo: 'Custódia e captação',
    render() {
      const e = esc();
      const ms = meses();
      const ult = ms[ms.length - 1], ano = ms.filter((m) => m >= '2026-01');
      const cust = M.mensal('custodia', e, ult), cust3 = M.mensal('custodia', e, ms[ms.length - 4]);
      const custIni = M.mensal('custodia', e, '2025-12');
      const captAno = U.soma(ano, (ym) => M.mensal('captacao', e, ym));
      const rendAno = U.soma(ano, (ym) => M.rendimentoMes(e, ym));
      const cli = M.mensal('clientes', e, ult), cliIni = M.mensal('clientes', e, '2025-12');
      const metaCust = e ? null : A.estado.meta('custodia', ult), metaCli = e ? null : A.estado.meta('clientes', ult);

      const segs = Object.keys(A.dados.SEGMENTOS).filter((s) => !filtro.segmento || s === filtro.segmento);
      const linhasSeg = segs.map((s) => {
        const es = { segmentos: [s], canais: filtro.canal ? [filtro.canal] : [] };
        const c = M.mensal('custodia', es, ult), c0 = M.mensal('custodia', es, '2025-12');
        const n = M.mensal('clientes', es, ult);
        return { s, c, var: c0 ? c / c0 - 1 : 0, capt: U.soma(ano, (ym) => M.mensal('captacao', es, ym)), n, media: n ? c / n : 0 };
      }).filter((l) => l.c > 0);
      const prods = Object.entries(A.dados.PRODUTOS).map(([k, p]) => {
        const ep = { ...(e || {}), produtos: [k] };
        const c = M.mensal('custodia', ep, ult);
        return { k, nome: p.nome, c, capt: U.soma(ano, (ym) => M.mensal('captacao', ep, ym)) };
      }).filter((l) => l.c > 0).sort((a, b) => b.c - a.c);
      const totProd = U.soma(prods, (p) => p.c);

      return `
      <header class="cabecalho">
        <div>
          <h1>Custódia e captação</h1>
          <p class="sub">Posição em renda fixa dos clientes, dinheiro que entrou e saiu, e quantos clientes têm saldo. Dados fictícios até ${U.data(A.dados.DATA_BASE)}.</p>
        </div>
      </header>
      <form class="filtros" aria-label="Filtros">
        <label>Segmento<select name="segmento">${opcoes(Object.keys(A.dados.SEGMENTOS), filtro.segmento, 'Todos')}</select></label>
        <label>Canal<select name="canal">${opcoes(A.dados.CANAIS, filtro.canal, 'Todos')}</select></label>
      </form>

      <section class="faixa-numeros" aria-label="Resumo">
        <div><span class="rotulo">Custódia no fim de ${U.MESES_LONGOS[+ult.slice(5) - 1]}</span><strong class="numero">${U.brlCompacto(cust)}</strong>
          <span class="nota ${cust >= cust3 ? 'ganho' : 'perda'}">${U.pct(cust / cust3 - 1)} em 3 meses${metaCust ? `; meta ${U.brlCompacto(metaCust)}` : ''}</span></div>
        <div><span class="rotulo">Captação líquida em 2026</span><strong class="numero ${captAno >= 0 ? '' : 'perda'}">${U.brlCompacto(captAno)}</strong>
          <span class="nota">${U.pct(captAno / custIni)} da custódia de dezembro</span></div>
        <div><span class="rotulo">Rendimento creditado em 2026</span><strong class="numero">${U.brlCompacto(rendAno)}</strong>
          <span class="nota">Crescimento que não veio de captação</span></div>
        <div><span class="rotulo">Clientes ativos</span><strong class="numero">${U.num(cli)}</strong>
          <span class="nota ${cli >= cliIni ? 'ganho' : 'perda'}">${cli - cliIni >= 0 ? '+' : ''}${U.num(cli - cliIni)} no ano${metaCli ? `; meta ${U.num(metaCli)}` : ''}</span></div>
      </section>

      <section class="painel-bloco">
        <div class="bloco-topo">
          <h2>De onde veio a variação da custódia</h2>
          <p class="legenda"><span class="leg-q c-ganho"></span>Captação líquida positiva <span class="leg-q c-perda"></span>negativa <span class="leg-q c-cinza"></span>Rendimento <span class="leg-ponto"></span>Variação total</p>
        </div>
        <p class="explica topo0">A custódia cresce por dois motivos: dinheiro novo (captação líquida) e rendimento das posições. Só o primeiro depende da mesa.</p>
        <div id="g-ponte"></div>
      </section>

      <div class="duas-colunas">
        <section class="painel-bloco">
          <div class="bloco-topo"><h2>Clientes ativos por semana</h2></div>
          <p class="explica topo0">Cliente ativo: saldo em renda fixa maior que zero no fim da semana.</p>
          <div id="g-clientes" class="area-grafico"></div>
        </section>
        <section class="painel-bloco">
          <div class="bloco-topo"><h2>Custódia por produto</h2></div>
          <ul class="barras-p">${prods.map((p) => `<li>
            <span class="bp-nome">${U.esc(p.nome)}</span>
            <span class="bp-trilho"><span style="width:${(p.c / prods[0].c) * 100}%"></span></span>
            <span class="bp-valor">${U.brlCompacto(p.c)} <small>${U.pct(p.c / totProd, 0, false)}</small></span>
            <span class="bp-capt ${p.capt >= 0 ? 'ganho' : 'perda'}">${p.capt >= 0 ? '+' : ''}${U.brlCompacto(p.capt)}</span></li>`).join('')}</ul>
          <p class="explica">Última coluna: captação líquida do produto em 2026.</p>
        </section>
      </div>

      <section class="painel-bloco">
        <div class="bloco-topo"><h2>Por segmento</h2></div>
        <div class="rolagem-leve"><table class="tabela">
          <thead><tr><th>Segmento</th><th class="n">Custódia</th><th class="n">Variação no ano</th><th class="n">Captação líquida 2026</th><th class="n">Clientes ativos</th><th class="n">Custódia por cliente</th></tr></thead>
          <tbody>${linhasSeg.map((l) => `<tr><th scope="row">${U.esc(l.s)}</th><td class="n">${U.brlCompacto(l.c)}</td>
            <td class="n ${l.var >= 0 ? 'ganho' : 'perda'}">${U.pct(l.var)}</td><td class="n ${l.capt >= 0 ? 'ganho' : 'perda'}">${U.brlCompacto(l.capt)}</td>
            <td class="n">${U.num(l.n)}</td><td class="n">${U.brlCompacto(l.media)}</td></tr>`).join('')}</tbody>
        </table></div>
      </section>`;
    },

    montar(raiz) {
      const e = esc();
      A.graficos.ponte(raiz.querySelector('#g-ponte'), meses().map((ym) => ({ ym, captacao: M.mensal('captacao', e, ym), rendimento: M.rendimentoMes(e, ym) })));
      const sem = M.semanas(A.dados.INICIO, A.impacto.ultimaSemanaCompleta());
      const v = M.serie('clientes', e, sem);
      A.graficos.linhas(raiz.querySelector('#g-clientes'), {
        rotulo: 'Clientes ativos por semana',
        series: [{ nome: 'Clientes ativos', cor: 'var(--tinta)', pontos: sem.map((s, i) => ({ x: s, y: v[i] })) }],
        faixas: A.estado.iniciativas().filter((i) => i.kpi === 'clientes' || i.kpi === 'captacao').filter((i) => i.inicio <= A.dados.DATA_BASE).map((i) => ({ de: i.inicio, ate: i.fim, rotulo: i.id })),
        formatoY: (x) => U.num(x), altura: 230, margemEsq: 52,
      });
      raiz.querySelector('.filtros').addEventListener('change', (ev) => {
        filtro[ev.target.name] = ev.target.value;
        A.app.renderizar();
      });
    },
  };
})(window.Alavanca);
