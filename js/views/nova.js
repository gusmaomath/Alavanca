/* Nova iniciativa: formulário do Plan com checklist ao vivo e leitura simulada */
(function (A) {
  'use strict';
  const U = A.util, C = A.comp;

  const DIMS = [
    { campo: 'produtos', rotulo: 'Produtos', opcoes: () => Object.entries(A.dados.PRODUTOS).map(([k, p]) => [k, p.nome]) },
    { campo: 'prazos', rotulo: 'Prazos', opcoes: () => A.dados.PRAZOS.map((p) => [p, `${p} ano${p > 1 ? 's' : ''}`]) },
    { campo: 'segmentos', rotulo: 'Segmentos', opcoes: () => Object.keys(A.dados.SEGMENTOS).map((s) => [s, s]) },
    { campo: 'canais', rotulo: 'Canais', opcoes: () => A.dados.CANAIS.map((c) => [c, c]) },
  ];

  function grupoRecorte(prefixo, titulo, explica) {
    return `<fieldset class="recorte-form">
      <legend>${titulo}</legend>
      <p class="explica">${explica}</p>
      ${DIMS.map((d) => `<div class="dim"><span class="dim-rotulo" id="${prefixo}-${d.campo}">${d.rotulo}</span>
        <div class="chips" role="group" aria-labelledby="${prefixo}-${d.campo}">
          ${d.opcoes().map(([v, t]) => `<label class="chip"><input type="checkbox" name="${prefixo}.${d.campo}" value="${v}"><span>${U.esc(t)}</span></label>`).join('')}
        </div></div>`).join('')}
    </fieldset>`;
  }

  function ler(form, id) {
    const fd = new FormData(form);
    const recorte = (p) => {
      const r = {};
      for (const d of DIMS) {
        r[d.campo] = fd.getAll(`${p}.${d.campo}`).map((v) => (d.campo === 'prazos' ? +v : v));
      }
      return r;
    };
    const min = parseFloat(String(fd.get('efeitoMinimo') || '').replace(',', '.'));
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
      responsavel: (fd.get('responsavel') || '').trim(),
      origem: fd.get('origem') || '',
      etapa: 'plan',
      execucao: [],
    };
  }

  A.views.nova = {
    titulo: 'Nova iniciativa',
    render(params) {
      const origem = params.origem || '';
      return `
      <nav class="trilha"><a href="#/iniciativas">Iniciativas</a></nav>
      <header class="cabecalho"><div>
        <h1>Nova iniciativa</h1>
        <p class="sub">Tudo aqui é o Plan. A execução só é liberada quando o checklist estiver completo.</p>
      </div></header>
      <div class="form-layout">
        <form id="form-nova" novalidate>
          <label for="f-titulo">Nome da iniciativa</label>
          <input id="f-titulo" name="titulo" required maxlength="90" placeholder="Ex.: Spread −5 bps em LCA de 2 anos no Private">

          <label for="f-hipotese">Hipótese</label>
          <textarea id="f-hipotese" name="hipotese" rows="3" placeholder="Se fizermos X para o público Y, a receita de Z sobe pelo menos N%."></textarea>

          <div class="linha-campos">
            <div><label for="f-alavanca">Alavanca</label>
              <select id="f-alavanca" name="alavanca"><option value="">Escolha</option>${Object.entries(A.dados.ALAVANCAS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
            <div><label for="f-kpi">KPI de sucesso</label>
              <select id="f-kpi" name="kpi"><option value="">Escolha</option>${Object.entries(A.dados.KPIS).map(([k, v]) => `<option value="${k}" ${k === 'receita' ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
          </div>

          ${grupoRecorte('escopo', 'Escopo tratado', 'Onde a ação vai acontecer. Deixe uma dimensão em branco para incluir tudo.')}
          ${grupoRecorte('controle', 'Grupo de controle', 'Um recorte parecido que não recebe a ação. Ex.: mesmo produto em outro segmento ou canal.')}

          <div class="linha-campos">
            <div><label for="f-inicio">Início</label><input id="f-inicio" type="date" name="inicio"></div>
            <div><label for="f-fim">Fim</label><input id="f-fim" type="date" name="fim"></div>
            <div><label for="f-min">Efeito mínimo (%)</label><input id="f-min" name="efeitoMinimo" inputmode="decimal" placeholder="5"></div>
          </div>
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
          <h2>Leitura com dados históricos</h2>
          <div id="simulacao"><p class="explica">Escolha escopo, controle e uma janela já passada para ver o que o motor de impacto leria nesse período.</p></div>
        </aside>
      </div>`;
    },

    montar(raiz) {
      const form = raiz.querySelector('#form-nova');
      const id = A.estado.proximoId();

      const atualizar = () => {
        const ini = ler(form, id);
        const g = A.impacto.gate(ini, A.estado.iniciativas());
        raiz.querySelector('#gate-vivo').innerHTML = C.gate(g);
        raiz.querySelector('#b-executar').disabled = !g.ok;
        const sim = raiz.querySelector('#simulacao');
        if (A.impacto.escopoVazio(ini.escopo) || A.impacto.escopoVazio(ini.controle) || !ini.inicio || !ini.fim || ini.inicio >= ini.fim) return;
        const r = A.impacto.did(ini, A.dados.ops);
        sim.innerHTML = r.status === 'ok'
          ? `<p class="sim-numero"><span class="marca">${U.pct(r.efeito)}</span></p>
             <p>${C.veredito(r)}</p><p class="explica">${C.pctIC(r)}. ${r.semPos} semanas contra ${r.semPre} de base. Os dados fictícios só têm efeito plantado nas iniciativas do catálogo, então um recorte qualquer tende a dar "sem efeito claro".</p>`
          : `<p class="explica">${U.esc(C.statusLeitura(r))}</p>`;
      };
      form.addEventListener('input', atualizar);
      form.addEventListener('change', atualizar);
      atualizar();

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
