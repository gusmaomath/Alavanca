/* Nova iniciativa: formulário do Plan com checklist ao vivo, poder estatístico, sugestão de controle e leitura simulada */
(function (A) {
  'use strict';
  const U = A.util, C = A.comp, I = A.impacto;

  const DIMS = [
    { campo: 'produtos', rotulo: 'Produtos', opcoes: () => Object.entries(A.dados.PRODUTOS).map(([k, p]) => [k, p.nome]) },
    { campo: 'prazos', rotulo: 'Prazos', opcoes: () => A.dados.PRAZOS.map((p) => [p, `${p} ano${p > 1 ? 's' : ''}`]) },
    { campo: 'segmentos', rotulo: 'Segmentos', opcoes: () => Object.keys(A.dados.SEGMENTOS).map((s) => [s, s]) },
    { campo: 'canais', rotulo: 'Canais', opcoes: () => A.dados.CANAIS.map((c) => [c, c]) },
  ];

  let sugestoes = [];

  function grupoRecorte(prefixo, titulo, explica, extra) {
    return `<fieldset class="recorte-form" id="fs-${prefixo}">
      <legend>${titulo}</legend>
      <p class="explica">${explica}</p>
      ${DIMS.map((d) => `<div class="dim"><span class="dim-rotulo" id="${prefixo}-${d.campo}">${d.rotulo}</span>
        <div class="chips" role="group" aria-labelledby="${prefixo}-${d.campo}">
          ${d.opcoes().map(([v, t]) => `<label class="chip"><input type="checkbox" name="${prefixo}.${d.campo}" value="${v}"><span>${U.esc(t)}</span></label>`).join('')}
        </div></div>`).join('')}
      ${extra || ''}
    </fieldset>`;
  }

  function ler(form, id) {
    const fd = new FormData(form);
    const recorte = (p) => {
      const r = {};
      for (const d of DIMS) r[d.campo] = fd.getAll(`${p}.${d.campo}`).map((v) => (d.campo === 'prazos' ? +v : v));
      return r;
    };
    const num = (v) => parseFloat(String(v || '').replace(',', '.'));
    const min = num(fd.get('efeitoMinimo'));
    const guardrails = A.metricas.LISTA
      .filter((m) => fd.get(`g.${m.id}`))
      .map((m) => ({ metrica: m.id, queda: m.tipo === 'saldo' ? 0 : (isFinite(num(fd.get(`gq.${m.id}`))) ? num(fd.get(`gq.${m.id}`)) / 100 : 0.1) }));
    return {
      id,
      titulo: (fd.get('titulo') || '').trim(),
      hipotese: (fd.get('hipotese') || '').trim(),
      alavanca: fd.get('alavanca') || '',
      kpi: fd.get('kpi') || '',
      escopo: recorte('escopo'),
      controle: recorte('controle'),
      inicio: fd.get('inicio') || '',
      fim: fd.get('fim') || '',
      efeitoMinimo: isFinite(min) ? min / 100 : null,
      guardrails: guardrails.filter((g) => g.metrica !== fd.get('kpi')),
      responsavel: (fd.get('responsavel') || '').trim(),
      krs: fd.getAll('krs'),
      parametros: Object.fromEntries((A.dados.PARAMETROS[fd.get('alavanca')] || []).map((p) => [p.id, num(fd.get(`p.${p.id}`))]).filter(([, v]) => isFinite(v))),
      origem: fd.get('origem') || '',
      etapa: 'plan',
      execucao: [],
    };
  }

  A.views.nova = {
    titulo: 'Nova iniciativa',
    render(params) {
      const origem = params.origem || '';
      const krPre = params.kr || '';
      const krs = A.okr.todosKrs().filter((k) => A.okr.decorrido(A.okr.TRIMESTRES[k.objetivo.trimestre]) < 1);
      return `
      <nav class="trilha"><a href="#/iniciativas">Iniciativas</a></nav>
      <header class="cabecalho"><div>
        <h1>Nova iniciativa</h1>
        <p class="sub">Tudo aqui é o Plan. A execução só é liberada quando os itens obrigatórios do checklist estiverem completos.</p>
      </div></header>
      <div class="form-layout">
        <form id="form-nova" novalidate>
          <label for="f-titulo">Nome da iniciativa</label>
          <input id="f-titulo" name="titulo" required maxlength="90" placeholder="Ex.: Spread −5 bps em LCA de 2 anos no Private">

          <label for="f-hipotese">Hipótese</label>
          <textarea id="f-hipotese" name="hipotese" rows="3" placeholder="Se fizermos X para o público Y, a métrica Z sobe pelo menos N%."></textarea>

          <div class="linha-campos">
            <div><label for="f-alavanca">Alavanca</label>
              <select id="f-alavanca" name="alavanca"><option value="">Escolha</option>${Object.entries(A.dados.ALAVANCAS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
            <div><label for="f-kpi">Métrica principal</label>
              <select id="f-kpi" name="kpi">${A.metricas.LISTA.map((m) => `<option value="${m.id}" ${m.id === 'receita' ? 'selected' : ''}>${m.nome}</option>`).join('')}</select></div>
          </div>

          <div id="parametros"></div>

          ${grupoRecorte('escopo', 'Escopo tratado', 'Onde a ação vai acontecer. Deixe uma dimensão em branco para incluir tudo. Custódia, resgates e clientes não têm prazo, então o filtro de prazo vale só para boletas.')}
          ${grupoRecorte('controle', 'Grupo de controle', 'Um recorte parecido que não recebe a ação. Ex.: mesmo produto em outro segmento ou canal.',
            '<div class="acoes"><button type="button" class="botao secundario" data-acao="sugerir">Sugerir controle pelo histórico</button></div><div id="sugestoes" aria-live="polite"></div>')}

          <div class="linha-campos">
            <div><label for="f-inicio">Início</label><input id="f-inicio" type="date" name="inicio"></div>
            <div><label for="f-fim">Fim</label><input id="f-fim" type="date" name="fim"></div>
            <div><label for="f-min">Efeito mínimo (%)</label><input id="f-min" name="efeitoMinimo" inputmode="decimal" placeholder="5"><small id="min-ajuda" class="ajuda">Variação sobre o controle</small></div>
          </div>

          <fieldset class="recorte-form">
            <legend>Métricas de proteção</legend>
            <p class="explica">O que não pode piorar enquanto a métrica principal sobe. Ex.: o ROA numa redução de spread, a captação numa campanha.</p>
            <div class="protecoes-form">${A.metricas.LISTA.map((m) => `<div class="protecao-linha">
              <label class="chip"><input type="checkbox" name="g.${m.id}" value="1"><span>${U.esc(m.nome)}</span></label>
              ${m.tipo === 'saldo' ? '<span class="ajuda">não pode piorar</span>' : `<label class="limite">queda máxima <input name="gq.${m.id}" inputmode="decimal" value="10" aria-label="Queda máxima de ${U.esc(m.nome)} em %"> %</label>`}
            </div>`).join('')}</div>
          </fieldset>

          <fieldset class="recorte-form">
            <legend>Resultados-chave (OKR)</legend>
            <p class="explica">A que resultado-chave do trimestre esta iniciativa responde. O efeito medido dela aparece no OKR.</p>
            <div class="chips coluna-chips">${krs.map((k) => `<label class="chip"><input type="checkbox" name="krs" value="${k.id}" ${k.id === krPre ? 'checked' : ''}><span><b>${k.id}</b> ${U.esc(k.texto)}</span></label>`).join('') || '<span class="vazio">Nenhum OKR aberto.</span>'}</div>
          </fieldset>

          <div class="linha-campos">
            <div><label for="f-resp">Responsável</label><input id="f-resp" name="responsavel" maxlength="60"></div>
            <div><label for="f-origem">Origem no SWOT</label>
              <select id="f-origem" name="origem"><option value="">Nenhuma</option>${A.dados.swot.map((s) => `<option value="${s.id}" ${s.id === origem ? 'selected' : ''}>${s.id} ${U.esc(s.texto)}</option>`).join('')}</select></div>
          </div>
          <p id="erro-form" class="erro" hidden></p>
          <div class="acoes">
            <button class="botao secundario" type="submit" name="acao" value="plan">Salvar no Plan</button>
            <button class="botao" type="submit" name="acao" value="do" id="b-executar" disabled>Salvar e começar execução</button>
          </div>
        </form>
        <aside class="lateral" aria-live="polite">
          <h2>Checklist do Plan</h2>
          <div id="gate-vivo"></div>
          <h2>Poder da leitura</h2>
          <div id="poder-vivo"><p class="explica">Escolha escopo, controle, janela e efeito mínimo para ver o menor efeito que a leitura consegue detectar.</p></div>
          <h2>Leitura com dados históricos</h2>
          <div id="simulacao"><p class="explica">Com uma janela já passada, mostra o que o motor de impacto leria nesse período.</p></div>
        </aside>
      </div>`;
    },

    montar(raiz) {
      const form = raiz.querySelector('#form-nova');
      const id = A.estado.proximoId();
      let protecaoTocada = false;

      const desenharParametros = () => {
        const defs = A.dados.PARAMETROS[form.alavanca.value] || [];
        raiz.querySelector('#parametros').innerHTML = defs.length ? `<div class="linha-campos">${defs.map((p) => `<div>
          <label for="p-${p.id}">${U.esc(p.nome)} (${p.unidade})</label>
          <input id="p-${p.id}" name="p.${p.id}" inputmode="decimal" placeholder="${p.unidade === 'bps' ? 'Ex.: 45' : p.unidade === 'R$' ? 'Ex.: 150000' : 'Ex.: 80'}">
        </div>`).join('')}</div>` : '';
      };
      form.alavanca.addEventListener('change', () => {
        desenharParametros();
        /* alavanca de ROA: ROA vira a métrica principal e o volume entra como proteção */
        if (form.alavanca.value === 'roa') {
          form.kpi.value = 'roa';
          if (!protecaoTocada) form.querySelector('input[name="g.volume"]').checked = true;
        }
      });
      form.querySelectorAll('input[name^="g."]').forEach((el) => el.addEventListener('change', () => { protecaoTocada = true; }));

      const atualizar = () => {
        const ini = ler(form, id);
        const met = A.metricas.get(ini.kpi);
        raiz.querySelector('#min-ajuda').textContent = met.tipo === 'saldo' ? 'Em % da custódia do recorte, somado na janela' : 'Variação sobre o controle';
        const g = I.gate(ini, A.estado.iniciativas());
        raiz.querySelector('#gate-vivo').innerHTML = C.gate(g);
        raiz.querySelector('#b-executar').disabled = !g.ok;

        const p = ini.inicio && ini.fim && ini.inicio < ini.fim ? I.poder(ini) : null;
        raiz.querySelector('#poder-vivo').innerHTML = p
          ? `<p class="sim-numero">${U.esc(I.fmtMde(p))}</p><p class="explica">Menor efeito detectável em ${p.semanas} semanas (80% de poder, 95% de confiança).
             ${ini.efeitoMinimo ? (p.suficiente ? 'Cobre o efeito mínimo.' : p.necessarias ? `Para detectar ${U.pct(ini.efeitoMinimo, 0, false)}, a janela precisaria de ${p.necessarias} semanas.` : 'Nem 52 semanas bastariam: amplie o escopo ou o controle.') : ''}</p>`
          : '<p class="explica">Escolha escopo, controle e janela para ver o menor efeito que a leitura consegue detectar.</p>';

        const sim = raiz.querySelector('#simulacao');
        if (I.escopoVazio(ini.escopo) || I.escopoVazio(ini.controle) || !ini.inicio || !ini.fim || ini.inicio >= ini.fim) return;
        const r = I.did(ini);
        sim.innerHTML = r.status === 'ok'
          ? `<p class="sim-numero"><span class="marca">${U.esc(I.formatarEfeito(r))}</span></p>
             <p>${C.veredito(r)}</p><p class="explica">${C.pctIC(r)}. ${r.semPos} semanas contra ${r.semPre} de base. Os dados fictícios só têm efeito plantado nas iniciativas do catálogo, então um recorte qualquer tende a dar "sem efeito claro".</p>`
          : `<p class="explica">${U.esc(C.statusLeitura(r))}</p>`;
      };
      form.addEventListener('input', atualizar);
      form.addEventListener('change', atualizar);
      atualizar();

      raiz.addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-acao]');
        if (!b) return;
        const alvo = raiz.querySelector('#sugestoes');
        if (b.dataset.acao === 'sugerir') {
          const ini = ler(form, id);
          if (I.escopoVazio(ini.escopo)) { alvo.innerHTML = '<p class="erro">Defina o escopo tratado primeiro.</p>'; return; }
          sugestoes = I.sugerirControle(ini, A.estado.iniciativas());
          alvo.innerHTML = sugestoes.length
            ? `<ol class="sugestoes-lista">${sugestoes.map((s, i) => `<li><span><b>${U.esc(s.descricao)}</b><small>MDE ${U.esc(I.fmtMde(s.poder))}, ${U.num(s.n, 0)} boletas por semana</small></span>
               <button type="button" class="botao secundario pequeno" data-acao="usar" data-indice="${i}">Usar</button></li>`).join('')}</ol>`
            : '<p class="explica">Nenhum recorte parecido com histórico suficiente. Tente um escopo com mais de uma dimensão definida.</p>';
        }
        if (b.dataset.acao === 'usar') {
          const s = sugestoes[+b.dataset.indice];
          if (!s) return;
          form.querySelectorAll('input[name^="controle."]').forEach((cb) => {
            const campo = cb.name.split('.')[1];
            cb.checked = (s.controle[campo] || []).map(String).includes(cb.value);
          });
          alvo.innerHTML = `<p class="explica">Controle aplicado: ${U.esc(s.descricao)}.</p>`;
          atualizar();
        }
      });

      form.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const ini = ler(form, id);
        const erro = raiz.querySelector('#erro-form');
        if (!ini.titulo) {
          erro.textContent = 'Dê um nome à iniciativa antes de salvar.';
          erro.hidden = false;
          form.titulo.focus();
          return;
        }
        if (ev.submitter?.value === 'do') ini.etapa = 'do';
        A.estado.criar(ini);
        location.hash = `#/iniciativa/${ini.id}`;
        A.app.avisar(ini.etapa === 'do' ? 'Iniciativa criada e em execução' : 'Iniciativa salva no Plan');
      });
      form.titulo.addEventListener('input', () => { raiz.querySelector('#erro-form').hidden = true; });
    },
  };
})(window.Alavanca);
