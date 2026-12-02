/* Painel: meta do mês, receita semanal com as janelas das iniciativas e últimas leituras */
(function (A) {
  'use strict';
  const U = A.util, C = A.comp;

  function resumo() {
    const { ops, metas, DATA_BASE } = A.dados;
    const mesAtual = U.mes(DATA_BASE);
    const porMes = U.agrupar(ops, (o) => U.mes(o.data));
    const meses = Object.keys(metas).filter((ym) => ym <= mesAtual).map((ym) => ({
      ym, meta: metas[ym], receita: U.soma(porMes.get(ym) || [], (o) => o.receita), parcial: ym === mesAtual && false,
    }));
    const atual = meses[meses.length - 1];
    const ytd = U.soma(meses, (m) => m.receita), ytdMeta = U.soma(meses, (m) => m.meta);
    const inis = A.estado.iniciativas();
    const leituras = inis.map((i) => ({ ini: i, r: A.impacto.did(i, ops) }));
    const incremental = U.soma(leituras.filter((l) => l.r.status === 'ok' && l.r.veredito === 'positivo'), (l) => l.r.incremental);
    return { meses, atual, ytd, ytdMeta, inis, leituras, incremental };
  }

  A.views.painel = {
    titulo: 'Painel',
    render() {
      const r = resumo();
      const porEtapa = A.estado.ETAPAS.map((e) => ({ ...e, n: r.inis.filter((i) => i.etapa === e.id).length }));
      const lidas = r.leituras.filter((l) => l.r.status === 'ok').sort((a, b) => (b.ini.inicio > a.ini.inicio ? 1 : -1));

      return `
      <header class="cabecalho">
        <div>
          <h1>Painel da mesa</h1>
          <p class="sub">Renda fixa, dados fictícios até ${U.data(A.dados.DATA_BASE)}.</p>
        </div>
        <a class="botao" href="#/nova">Nova iniciativa</a>
      </header>

      <section class="faixa-numeros" aria-label="Resumo">
        <div>
          <span class="rotulo">Receita em ${U.MESES_LONGOS[+r.atual.ym.slice(5) - 1]}</span>
          <strong class="numero">${U.brlCompacto(r.atual.receita)}</strong>
          <span class="nota ${r.atual.receita >= r.atual.meta ? 'ganho' : 'perda'}">${U.pct(r.atual.receita / r.atual.meta - 1)} vs meta de ${U.brlCompacto(r.atual.meta)}</span>
        </div>
        <div>
          <span class="rotulo">Acumulado de 2026</span>
          <strong class="numero">${U.brlCompacto(r.ytd)}</strong>
          <span class="nota ${r.ytd >= r.ytdMeta ? 'ganho' : 'perda'}">${U.pct(r.ytd / r.ytdMeta - 1)} vs meta acumulada</span>
        </div>
        <div>
          <span class="rotulo">Receita incremental medida</span>
          <strong class="numero"><span class="marca">${U.brlCompacto(r.incremental)}</span></strong>
          <span class="nota">Soma das iniciativas com efeito positivo contra o controle</span>
        </div>
        <div>
          <span class="rotulo">Iniciativas por etapa</span>
          <div class="mini-etapas">${porEtapa.map((e) => `<a href="#/iniciativas" class="mini-etapa"><b>${e.n}</b>${C.etapa(e.id)}</a>`).join('')}</div>
        </div>
      </section>

      <section class="painel-bloco">
        <div class="bloco-topo">
          <h2>Receita semanal e janelas das iniciativas</h2>
          <p class="legenda"><span class="leg-faixa"></span>Período em que cada iniciativa esteve ativa</p>
        </div>
        <div id="g-receita" class="area-grafico"></div>
      </section>

      <div class="duas-colunas">
        <section class="painel-bloco">
          <div class="bloco-topo">
            <h2>Receita mensal contra a meta</h2>
            <p class="legenda"><span class="leg-meta"></span>Meta do mês</p>
          </div>
          <div id="g-meses"></div>
        </section>

        <section class="painel-bloco">
          <div class="bloco-topo"><h2>Leituras mais recentes</h2></div>
          <ul class="leituras">
            ${lidas.map(({ ini, r: d }) => `
              <li><a href="#/iniciativa/${ini.id}">
                <span class="leitura-id">${ini.id}</span>
                <span class="leitura-titulo">${U.esc(ini.titulo)}</span>
                <span class="leitura-dados">${C.veredito(d)}
                  <b class="${d.efeito >= 0 ? 'ganho' : 'perda'}">${U.pct(d.efeito)}</b>
                </span>
              </a></li>`).join('')}
          </ul>
        </section>
      </div>`;
    },

    montar(raiz) {
      const { ops } = A.dados;
      const base = A.dados.DATA_BASE;
      const ultimaCompleta = U.diasEntre(U.semana(base), base) < 4 ? U.addDias(U.semana(base), -1) : base;
      const serie = A.impacto.semanal(ops, null, '2026-01-05', ultimaCompleta);
      const inis = A.estado.iniciativas().filter((i) => i.inicio <= A.dados.DATA_BASE);
      A.graficos.linhas(raiz.querySelector('#g-receita'), {
        rotulo: 'Receita semanal da mesa em 2026',
        series: [{ nome: 'Receita', cor: 'var(--tinta)', pontos: serie.map((s) => ({ x: s.semana, y: s.receita })) }],
        faixas: inis.map((i) => ({ de: i.inicio, ate: i.fim, rotulo: i.id })),
        formatoY: (v) => U.brlCompacto(v).replace('R$ ', ''),
        formatoDica: U.brlCompacto,
        altura: 280,
      });
      A.graficos.barrasMeta(raiz.querySelector('#g-meses'), resumo().meses);
    },
  };
})(window.Alavanca);
