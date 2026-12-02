/* Alavanca — rotas declarativas e renderização */
(function (A) {
  'use strict';

  /* registro de rotas: para adicionar uma tela, crie a view e declare a rota aqui */
  const ROTAS = [
    { padrao: /^\/?$/, view: 'painel', menu: 'painel' },
    { padrao: /^\/painel$/, view: 'painel', menu: 'painel' },
    { padrao: /^\/iniciativas$/, view: 'iniciativas', menu: 'iniciativas' },
    { padrao: /^\/iniciativa\/(?<id>INI-\d+)$/, view: 'ficha', menu: 'iniciativas' },
    { padrao: /^\/nova$/, view: 'nova', menu: 'iniciativas' },
    { padrao: /^\/okrs$/, view: 'okrs', menu: 'okrs' },
    { padrao: /^\/custodia$/, view: 'custodia', menu: 'custodia' },
    { padrao: /^\/metas$/, view: 'metas', menu: 'metas' },
    { padrao: /^\/aprendizados$/, view: 'aprendizados', menu: 'aprendizados' },
    { padrao: /^\/swot$/, view: 'swot', menu: 'swot' },
    { padrao: /^\/fluxo$/, view: 'fluxo', menu: 'fluxo' },
  ];

  function resolver() {
    const [caminho, busca] = location.hash.replace(/^#/, '').split('?');
    const params = Object.fromEntries(new URLSearchParams(busca || ''));
    for (const r of ROTAS) {
      const m = caminho.match(r.padrao);
      if (m) return { ...r, params: { ...params, ...(m.groups || {}) } };
    }
    return { ...ROTAS[0], params };
  }

  let rotaAnterior = null;

  function renderizar(aviso) {
    const rota = resolver();
    const view = A.views[rota.view];
    const conteudo = document.getElementById('conteudo');
    const pagina = document.createElement('div');
    pagina.className = `pagina pagina-${rota.view}`;
    pagina.innerHTML = view.render(rota.params);
    conteudo.replaceChildren(pagina);
    if (view.montar) view.montar(pagina, rota.params);

    document.title = `${view.titulo} | Alavanca`;
    document.querySelectorAll('.menu a').forEach((a) => {
      if (a.dataset.menu === rota.menu) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.getElementById('restaurar').hidden = !A.estado.temAlteracoes();

    const chave = location.hash;
    if (chave !== rotaAnterior) {
      window.scrollTo(0, 0);
      const h1 = pagina.querySelector('h1');
      if (h1 && rotaAnterior !== null) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
      rotaAnterior = chave;
    }
    if (aviso) avisar(aviso);
  }

  let timer;
  function avisar(texto) {
    const el = document.getElementById('aviso');
    el.textContent = texto;
    el.classList.add('visivel');
    clearTimeout(timer);
    timer = setTimeout(() => el.classList.remove('visivel'), 2600);
  }

  A.app = { renderizar, avisar };

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('conteudo').innerHTML = '<p class="carregando">Gerando a base fictícia de fluxo, custódia e clientes…</p>';
    setTimeout(iniciar, 30);
  });

  function iniciar() {
    A.dados.carregar();
    window.addEventListener('hashchange', () => renderizar());
    let r, largura = window.innerWidth;
    window.addEventListener('resize', () => {
      clearTimeout(r);
      r = setTimeout(() => {
        if (window.innerWidth === largura || resolver().view === 'nova') return;
        largura = window.innerWidth;
        renderizar();
      }, 200);
    });
    document.getElementById('restaurar').addEventListener('click', () => {
      A.estado.restaurar();
      renderizar('Demonstração restaurada');
    });
    renderizar();
  }
})(window.Alavanca);
