/* Alavanca — gráficos em SVG, sem dependências */
(function (A) {
  'use strict';
  const U = A.util;

  function ticks(min, max, n) {
    const passoBruto = (max - min) / n;
    const mag = Math.pow(10, Math.floor(Math.log10(passoBruto || 1)));
    const passo = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((p) => p >= passoBruto) || mag * 10;
    const ini = Math.floor(min / passo) * passo;
    const out = [];
    for (let v = ini; v <= max + passo * 0.001; v += passo) out.push(+v.toFixed(10));
    return out;
  }

  /*
   * cfg = {
   *   series: [{ id, nome, cor, tracejado, espessura, pontos: [{ x: 'AAAA-MM-DD', y }] }],
   *   faixas: [{ de, ate, rotulo }],      janelas destacadas com marca-texto
   *   marcos: [{ x, rotulo }],            linhas verticais
   *   referencia: número,                 linha horizontal (ex.: índice 100)
   *   formatoY, formatoDica, altura
   * }
   */
  function linhas(el, cfg) {
    const W = Math.max(320, el.clientWidth || 720);
    const H = cfg.altura || 260;
    const m = { t: 22, r: 14, b: 28, l: cfg.margemEsq || 64 };
    const pts = cfg.series.flatMap((s) => s.pontos.filter((p) => p.y != null));
    if (!pts.length) { el.innerHTML = '<p class="vazio">Sem dados no período.</p>'; return; }

    const xs = pts.map((p) => U.ms(p.x));
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    let y0 = cfg.yMin ?? Math.min(...pts.map((p) => p.y)), y1 = Math.max(...pts.map((p) => p.y));
    if (cfg.referencia != null) { y0 = Math.min(y0, cfg.referencia); y1 = Math.max(y1, cfg.referencia); }
    const folga = (y1 - y0) * 0.08 || 1;
    if (cfg.yMin == null) y0 -= folga;
    y1 += folga;
    const ty = ticks(y0, y1, 4);
    y0 = Math.min(y0, ty[0]); y1 = Math.max(y1, ty[ty.length - 1]);

    const sx = (iso) => m.l + ((U.ms(iso) - x0) / (x1 - x0 || 1)) * (W - m.l - m.r);
    const sy = (v) => m.t + (1 - (v - y0) / (y1 - y0 || 1)) * (H - m.t - m.b);
    const fy = cfg.formatoY || ((v) => U.num(v));

    let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="${U.esc(cfg.rotulo || 'Gráfico')}">`;

    for (const f of cfg.faixas || []) {
      const a = Math.max(m.l, sx(f.de < U.iso(x0) ? U.iso(x0) : f.de));
      const b = Math.min(W - m.r, sx(f.ate > U.iso(x1) ? U.iso(x1) : f.ate));
      if (b <= a) continue;
      s += `<rect x="${a}" y="${m.t}" width="${b - a}" height="${H - m.t - m.b}" class="g-faixa"/>`;
      if (f.rotulo) {
        const fim = a + 4 + f.rotulo.length * 7 > W - 2;
        s += `<text x="${fim ? W - 2 : a + 4}" y="${m.t - 7}" ${fim ? 'text-anchor="end"' : ''} class="g-faixa-rotulo">${U.esc(f.rotulo)}</text>`;
      }
    }

    for (const v of ty) {
      s += `<line x1="${m.l}" x2="${W - m.r}" y1="${sy(v)}" y2="${sy(v)}" class="g-grade"/>`;
      s += `<text x="${m.l - 8}" y="${sy(v) + 4}" text-anchor="end" class="g-eixo">${U.esc(fy(v))}</text>`;
    }
    if (cfg.referencia != null) {
      s += `<line x1="${m.l}" x2="${W - m.r}" y1="${sy(cfg.referencia)}" y2="${sy(cfg.referencia)}" class="g-ref"/>`;
    }

    /* rótulos de mês no eixo x */
    const d0 = U.iso(x0), d1 = U.iso(x1);
    const meses = [];
    for (let ym = d0.slice(0, 7); ym <= d1.slice(0, 7);) {
      meses.push(ym);
      const [a, mm] = ym.split('-').map(Number);
      ym = mm === 12 ? `${a + 1}-01` : `${a}-${String(mm + 1).padStart(2, '0')}`;
    }
    const passoMes = meses.length > 8 && W < 560 ? 2 : 1;
    meses.forEach((ym, i) => {
      const dia = `${ym}-01` < d0 ? d0 : `${ym}-01`;
      if (i % passoMes) return;
      const x = sx(dia);
      if (x > W - m.r - 10) return;
      const rot = U.MESES[+ym.slice(5) - 1] + (ym.endsWith('-01') ? ` ${ym.slice(2, 4)}` : '');
      s += `<text x="${x}" y="${H - 8}" class="g-eixo">${rot}</text>`;
    });

    for (const mk of cfg.marcos || []) {
      if (mk.x < d0 || mk.x > d1) continue;
      s += `<line x1="${sx(mk.x)}" x2="${sx(mk.x)}" y1="${m.t}" y2="${H - m.b}" class="g-marco"/>`;
      if (mk.rotulo) s += `<text x="${sx(mk.x) + 4}" y="${H - m.b - 6}" class="g-marco-rotulo">${U.esc(mk.rotulo)}</text>`;
    }

    for (const serie of cfg.series) {
      const p = serie.pontos.filter((q) => q.y != null);
      if (!p.length) continue;
      const d = p.map((q, i) => `${i ? 'L' : 'M'}${sx(q.x).toFixed(1)},${sy(q.y).toFixed(1)}`).join('');
      s += `<path d="${d}" fill="none" stroke="${serie.cor}" stroke-width="${serie.espessura || 2}" stroke-linejoin="round" ${serie.tracejado ? `stroke-dasharray="${serie.tracejado}"` : ''}/>`;
    }

    s += `<line class="g-cursor" x1="0" x2="0" y1="${m.t}" y2="${H - m.b}" visibility="hidden"/>`;
    s += `<rect class="g-area" x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}" fill="transparent"/>`;
    s += '</svg><div class="g-dica" hidden></div>';
    el.innerHTML = s;
    el.classList.add('grafico');

    /* dica ao passar o mouse: ponto mais próximo da primeira série */
    const svg = el.querySelector('svg'), dica = el.querySelector('.g-dica'), cursor = el.querySelector('.g-cursor');
    const ref = cfg.series[0].pontos;
    const mover = (ev) => {
      const r = svg.getBoundingClientRect();
      const px = ((ev.clientX - r.left) / r.width) * W;
      let melhor = 0, dist = Infinity;
      ref.forEach((q, i) => { const dd = Math.abs(sx(q.x) - px); if (dd < dist) { dist = dd; melhor = i; } });
      const q = ref[melhor];
      const x = sx(q.x);
      cursor.setAttribute('x1', x); cursor.setAttribute('x2', x); cursor.setAttribute('visibility', 'visible');
      const linhasDica = cfg.series.map((se) => {
        const v = se.pontos.find((pp) => pp.x === q.x);
        return v && v.y != null ? `<span><i style="background:${se.cor}"></i>${U.esc(se.nome)}: <b>${U.esc((cfg.formatoDica || fy)(v.y))}</b></span>` : '';
      }).join('');
      dica.innerHTML = `<strong>Semana de ${U.dataCurta(q.x)}</strong>${linhasDica}`;
      dica.hidden = false;
      const esq = (x / W) * r.width;
      dica.style.left = `${Math.min(Math.max(esq + 12, 0), r.width - dica.offsetWidth - 4)}px`;
    };
    svg.addEventListener('mousemove', mover);
    svg.addEventListener('mouseleave', () => { dica.hidden = true; cursor.setAttribute('visibility', 'hidden'); });
  }

  /* barras de receita mensal com a meta como traço */
  function barrasMeta(el, meses) {
    const max = Math.max(...meses.map((m) => Math.max(m.receita, m.meta))) * 1.08;
    el.innerHTML = `<div class="barras">${meses.map((m) => {
      const h = (m.receita / max) * 100, hm = (m.meta / max) * 100;
      const bateu = m.receita >= m.meta;
      const rotulo = `${U.nomeMes(m.ym)}: ${U.brlCompacto(m.receita)} realizados, meta ${U.brlCompacto(m.meta)}`;
      return `<div class="barra${m.parcial ? ' parcial' : ''}" title="${U.esc(rotulo)}">
        <div class="barra-trilho">
          <div class="barra-valor ${bateu ? 'bateu' : ''}" style="height:${h}%"></div>
          <div class="barra-meta" style="bottom:${hm}%"></div>
        </div>
        <span class="barra-pct ${bateu ? 'ganho' : 'perda'}">${U.pct(m.receita / m.meta - 1, 0)}</span>
        <span class="barra-mes">${U.MESES[+m.ym.slice(5) - 1]}</span>
      </div>`;
    }).join('')}</div>`;
  }

  /* cascata: receita antes → efeitos → receita depois */
  function cascata(el, itens, formato) {
    const W = Math.max(320, el.clientWidth || 560), H = 230;
    const m = { t: 26, r: 8, b: 40, l: 8 };
    let acum = 0;
    const barras = itens.map((it) => {
      let de, ate;
      if (it.tipo === 'total') { de = 0; ate = it.valor; acum = it.valor; } else { de = acum; ate = acum + it.valor; acum = ate; }
      return { ...it, de, ate };
    });
    const totais = barras.filter((b) => b.tipo === 'total').map((b) => b.ate);
    const vals = barras.flatMap((b) => (b.tipo === 'total' ? [b.ate] : [b.de, b.ate]));
    /* eixo ampliado em torno das variações; avisado no rodapé quando não começa em zero */
    let lo = Math.min(...vals), hi = Math.max(...vals);
    const amplitude = Math.max(hi - lo, Math.max(...totais) * 0.02);
    lo = Math.max(0, lo - amplitude * 1.4);
    hi += amplitude * 0.25;
    const sy = (v) => m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b);
    const larg = (W - m.l - m.r) / barras.length;
    let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Decomposição da variação da receita">`;
    barras.forEach((b, i) => {
      const x = m.l + i * larg + larg * 0.18, w = larg * 0.64;
      const yA = sy(Math.max(b.de, b.ate)), yB = sy(Math.max(lo, Math.min(b.de, b.ate)));
      const cls = b.tipo === 'total' ? 'c-total' : b.valor >= 0 ? 'c-ganho' : 'c-perda';
      s += `<rect x="${x}" y="${yA}" width="${w}" height="${Math.max(1.5, yB - yA)}" class="${cls}" rx="2"/>`;
      if (i < barras.length - 1) {
        s += `<line x1="${x + w}" x2="${x + larg}" y1="${sy(b.ate)}" y2="${sy(b.ate)}" class="g-conector"/>`;
      }
      const txt = b.tipo === 'total' ? formato(b.valor) : (b.valor >= 0 ? '+' : '') + formato(b.valor);
      s += `<text x="${x + w / 2}" y="${yA - 7}" text-anchor="middle" class="g-valor">${U.esc(txt)}</text>`;
      s += `<text x="${x + w / 2}" y="${H - 18}" text-anchor="middle" class="g-eixo">${U.esc(b.rotulo)}</text>`;
    });
    s += '</svg>';
    el.innerHTML = s + (lo > 0 ? `<p class="explica">Eixo a partir de ${U.esc(formato(lo))}, não de zero, para as variações ficarem visíveis.</p>` : '');
  }

  A.graficos = { linhas, barrasMeta, cascata };
})(window.Alavanca);
