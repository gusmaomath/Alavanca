/* OKRs: objetivos do trimestre, resultados-chave calculados nas bases e iniciativas ligadas */
(function (A) {
  'use strict';
  const U = A.util, C = A.comp, O = A.okr;
  let trimestre = '2026-T4';

  const CONFIANCA = { alta: 'Confiança alta', media: 'Confiança média', baixa: 'Confiança baixa' };

  function barra(k) {
    if (k.progresso == null) return '<div class="okr-barra vazia"><span class="sr">Sem dados ainda</span></div>';
    const p = Math.max(0, Math.min(1, k.progresso));
    const cls = O.STATUS[k.status].classe.replace('v-', 'b-');
    return `<div class="okr-barra" role="img" aria-label="${U.esc(`${U.pct(k.progresso, 0, false)} do alvo, esperado ${U.pct(k.esperado, 0, false)}`)}">
      <span class="okr-preenchido ${cls}" style="width:${p * 100}%"></span>
      ${k.esperado < 1 ? `<span class="okr-esperado" style="left:${k.esperado * 100}%"></span>` : ''}
    </div>`;
  }

  function linhaKr(k) {
    const met = A.metricas.get(k.metrica);
    const st = O.STATUS[k.status];
    const de = k.modo === 'elevar' ? `${O.formatar(k.metrica, k.inicial)} → ` : '';
    return `<li class="kr">
      <div class="kr-topo">
        <div class="kr-titulo"><span class="kr-id">${k.id.split('-').slice(-1)[0]}</span><b>${U.esc(k.texto)}</b>
          <small>${U.esc(met.nome)} ${k.modo === 'acumular' ? 'somada no trimestre' : 'no fim do trimestre'}; ${U.esc(A.impacto.descreverEscopo(O.recorte(k.recorte)))}</small></div>
        <span class="veredito ${st.classe}">${st.texto}</span>
      </div>
      <div class="kr-numeros">
        <span>${de}<b>${O.formatar(k.metrica, k.atual)}</b> de ${O.formatar(k.metrica, k.alvo)}</span>
        <span class="kr-pct">${k.progresso == null ? '' : U.pct(k.progresso, 0, false)}</span>
      </div>
      ${barra(k)}
      <div class="kr-rodape">
        <span class="kr-inis">${k.iniciativas.length
          ? `Iniciativas: ${k.iniciativas.map((i) => `<a class="chip-link" href="#/iniciativa/${i.id}">${i.id}</a>`).join(' ')}`
          : `<span class="sem-ini">Nenhuma iniciativa ligada</span> <a class="botao-link" href="#/nova?kr=${encodeURIComponent(k.id)}">Criar iniciativa</a>`}</span>
        ${k.contribuicao && k.contribuicao.ids.length ? `<span>Medido em iniciativas: <span class="marca">${U.esc(O.formatar(k.metrica, k.contribuicao.total))}</span></span>` : ''}
      </div>
      ${k.ultimoCheckin ? `<p class="checkin"><span class="conf conf-${k.ultimoCheckin.confianca}">${CONFIANCA[k.ultimoCheckin.confianca]}</span> ${U.esc(k.ultimoCheckin.texto)} <time>${U.data(k.ultimoCheckin.data)}</time></p>` : ''}
      ${k.status !== 'planejado' && k.esperado < 1 ? `<details class="checkin-form"><summary>Registrar check-in</summary>
        <form data-acao="checkin" data-kr="${k.id}">
          <fieldset class="conf-opcoes"><legend class="sr">Confiança em atingir</legend>
            ${Object.entries(CONFIANCA).map(([v, t]) => `<label class="chip"><input type="radio" name="confianca" value="${v}" required><span>${t}</span></label>`).join('')}
          </fieldset>
          <label for="ci-${k.id}" class="sr">Comentário</label>
          <div class="linha-form"><input id="ci-${k.id}" name="texto" required maxlength="200" placeholder="O que mudou desde o último check-in">
          <button class="botao secundario" type="submit">Registrar</button></div>
        </form></details>` : ''}
    </li>`;
  }

  function cartaoObjetivo(o) {
    const krs = o.krs.map((k) => O.avaliar(k, o));
    const comDados = krs.filter((k) => k.progresso != null);
    const media = comDados.length ? U.media(comDados, (k) => Math.max(0, Math.min(1, k.progresso))) : null;
    return { krs, html: `<section class="objetivo" aria-labelledby="obj-${o.id}">
      <header>
        <div>
          <h2 id="obj-${o.id}">${U.esc(o.titulo)}</h2>
          <p class="obj-meta"><span>${U.esc(o.dono)}</span>${(o.swot || []).length ? `<span>SWOT: ${o.swot.map((s) => `<a class="chip-link" href="#/swot">${s}</a>`).join(' ')}</span>` : ''}</p>
        </div>
        ${media != null ? `<div class="obj-progresso"><strong>${U.pct(media, 0, false)}</strong><span>média dos KRs</span></div>` : ''}
      </header>
      <ul class="krs">${krs.map(linhaKr).join('')}</ul>
    </section>` };
  }

  function formNovo() {
    const linhasKr = [1, 2, 3].map((n) => `<div class="kr-novo">
      <span class="dim-rotulo">Resultado-chave ${n}${n > 1 ? ' (opcional)' : ''}</span>
      <div class="linha-campos">
        <div><label for="nk-t${n}">Descrição</label><input id="nk-t${n}" name="t${n}" maxlength="90" ${n === 1 ? 'required' : ''} placeholder="Ex.: Elevar o ROA do Private"></div>
        <div><label for="nk-m${n}">Métrica</label><select id="nk-m${n}" name="m${n}">${A.metricas.LISTA.map((m) => `<option value="${m.id}">${m.nome}</option>`).join('')}</select></div>
      </div>
      <div class="linha-campos">
        <div><label for="nk-s${n}">Segmento</label><select id="nk-s${n}" name="s${n}"><option value="">Mesa toda</option>${Object.keys(A.dados.SEGMENTOS).map((s) => `<option>${s}</option>`).join('')}</select></div>
        <div><label for="nk-p${n}">Produto</label><select id="nk-p${n}" name="p${n}"><option value="">Todos</option>${Object.entries(A.dados.PRODUTOS).map(([k, p]) => `<option value="${k}">${p.nome}</option>`).join('')}</select></div>
        <div><label for="nk-a${n}">Alvo</label><input id="nk-a${n}" name="a${n}" inputmode="decimal" ${n === 1 ? 'required' : ''} placeholder="R$ mi, bps ou clientes"></div>
      </div>
    </div>`).join('');
    return `<details class="painel-bloco novo-okr">
      <summary><h2>Novo objetivo</h2></summary>
      <form id="form-okr" novalidate>
        <div class="linha-campos">
          <div><label for="no-t">Objetivo</label><input id="no-t" name="titulo" required maxlength="90" placeholder="Ex.: Rentabilizar o Private"></div>
          <div><label for="no-tri">Trimestre</label><select id="no-tri" name="trimestre">${Object.entries(O.TRIMESTRES).map(([k, t]) => `<option value="${k}" ${k === trimestre ? 'selected' : ''}>${t.nome}</option>`).join('')}</select></div>
          <div><label for="no-d">Dono</label><input id="no-d" name="dono" maxlength="60"></div>
        </div>
        ${linhasKr}
        <p class="explica">Receita, volume e captação são somadas no trimestre (alvo em R$ milhões). ROA, custódia e clientes vão de onde estavam no fim do trimestre anterior até o alvo (bps, R$ milhões ou número de clientes).</p>
        <p id="erro-okr" class="erro" hidden></p>
        <div class="acoes"><button class="botao" type="submit">Criar objetivo</button></div>
      </form>
    </details>`;
  }

  A.views.okrs = {
    titulo: 'OKRs',
    render() {
      const tri = O.TRIMESTRES[trimestre];
      const objs = O.lista().filter((o) => o.trimestre === trimestre);
      const cartoes = objs.map(cartaoObjetivo);
      const krs = cartoes.flatMap((c) => c.krs);
      const cont = (sts) => krs.filter((k) => sts.includes(k.status)).length;
      const semIni = krs.filter((k) => !k.iniciativas.length).length;
      const e = O.decorrido(tri);
      const fechado = e >= 1;

      return `
      <header class="cabecalho">
        <div>
          <h1>OKRs</h1>
          <p class="sub">Objetivos do trimestre e resultados-chave medidos direto nas bases. Cada iniciativa se liga a um resultado-chave, e o efeito medido dela aparece aqui.</p>
        </div>
        ${C.abas('tri', Object.entries(O.TRIMESTRES).map(([k, t]) => [k, t.nome.replace(' de ', ' ')]), trimestre, 'Trimestre')}
      </header>

      <section class="faixa-numeros" aria-label="Resumo do trimestre">
        <div><span class="rotulo">${U.esc(tri.nome)}</span><strong class="numero">${U.pct(e, 0, false)}</strong><span class="nota">${fechado ? 'encerrado' : e > 0 ? 'do trimestre decorrido até a data-base' : 'ainda não começou'}</span></div>
        <div><span class="rotulo">${fechado ? 'KRs atingidos' : 'KRs no ritmo'}</span><strong class="numero ganho">${cont(fechado ? ['atingido'] : ['no-ritmo'])}</strong><span class="nota">de ${krs.length}</span></div>
        <div><span class="rotulo">${fechado ? 'Parciais ou não atingidos' : 'Em atenção ou fora do ritmo'}</span><strong class="numero perda">${cont(fechado ? ['parcial', 'nao-atingido'] : ['atencao', 'fora'])}</strong><span class="nota">de ${krs.length}</span></div>
        <div><span class="rotulo">KRs sem iniciativa</span><strong class="numero">${semIni}</strong><span class="nota">${semIni ? 'Resultado esperado sem ação planejada' : 'Todos têm ação ligada'}</span></div>
      </section>

      ${cartoes.length ? cartoes.map((c) => c.html).join('') : '<p class="vazio">Nenhum objetivo neste trimestre. Crie um abaixo.</p>'}
      <p class="legenda"><span class="leg-esperado"></span>Onde o KR deveria estar hoje, pela fração do trimestre decorrida</p>
      ${formNovo()}`;
    },

    montar(raiz) {
      raiz.addEventListener('click', (ev) => {
        const a = ev.target.closest('[data-aba="tri"]');
        if (a) { trimestre = a.dataset.valor; A.app.renderizar(); }
      });
      raiz.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const f = ev.target;
        if (f.dataset.acao === 'checkin') {
          A.estado.registrarCheckin(f.dataset.kr, { confianca: f.confianca.value, texto: f.texto.value.trim() });
          A.app.renderizar('Check-in registrado');
          return;
        }
        if (f.id === 'form-okr') {
          const fd = new FormData(f);
          const erro = raiz.querySelector('#erro-okr');
          const titulo = (fd.get('titulo') || '').trim();
          const tri = fd.get('trimestre');
          const n = O.lista().filter((o) => o.trimestre === tri).length + 1;
          const id = `${tri.slice(5)}-O${n}`;
          const krs = [];
          for (const i of [1, 2, 3]) {
            const texto = (fd.get(`t${i}`) || '').trim();
            const alvoBruto = parseFloat(String(fd.get(`a${i}`) || '').replace(/\./g, '').replace(',', '.'));
            if (!texto) continue;
            if (!isFinite(alvoBruto)) { erro.textContent = `Informe o alvo do resultado-chave ${i}.`; erro.hidden = false; return; }
            const metrica = fd.get(`m${i}`);
            const met = A.metricas.get(metrica);
            const alvo = metrica === 'roa' || metrica === 'clientes' ? alvoBruto : alvoBruto * 1e6;
            krs.push({
              id: `${id}-KR${krs.length + 1}`, texto, metrica, modo: met.tipo === 'fluxo' || met.tipo === 'saldo' ? 'acumular' : 'elevar',
              recorte: { segmentos: fd.get(`s${i}`) ? [fd.get(`s${i}`)] : [], produtos: fd.get(`p${i}`) ? [fd.get(`p${i}`)] : [] }, alvo,
            });
          }
          if (!titulo || !krs.length) { erro.textContent = 'Dê um nome ao objetivo e preencha pelo menos um resultado-chave.'; erro.hidden = false; return; }
          A.estado.criarOkr({ id, trimestre: tri, titulo, dono: (fd.get('dono') || '').trim() || 'Sem dono', swot: [], krs });
          trimestre = tri;
          A.app.renderizar('Objetivo criado');
        }
      });
    },
  };
})(window.Alavanca);
