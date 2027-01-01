/* Mon QG — petits graphiques SVG, sans bibliothèque.
   Couleurs : une seule série (violet validé pour le daltonisme et le contraste, clair et sombre),
   les points bruts en gris de contexte, grilles discrètes. Survol : info-bulle native (<title>). */
(function (QG) {
  'use strict';
  const U = QG.U;
  const C = {};
  const fmtNum = (n, d = 1) => (Math.round(n * 10 ** d) / 10 ** d).toLocaleString('fr-FR', { maximumFractionDigits: d });
  C.fmtNum = fmtNum;

  // Barres verticales (une série). data : [{ label, value, title, current }]
  C.bars = (data, { height = 170, fmt = (v) => fmtNum(v, 0), ariaLabel = '' } = {}) => {
    const W = 560, H = height, padL = 8, padR = 8, padT = 26, padB = 26;
    const max = Math.max(1, ...data.map((d) => d.value || 0));
    const n = data.length; const slot = (W - padL - padR) / n; const bw = Math.min(56, slot * 0.56);
    const y = (v) => padT + (H - padT - padB) * (1 - v / max);
    const bars = data.map((d, i) => {
      const x = padL + slot * i + (slot - bw) / 2; const top = y(d.value || 0); const base = H - padB;
      const h = base - top; const r = Math.min(4, h / 2);
      const path = h > 0 ? `M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${base} Z` : '';
      return `<g class="ch-bar ${d.current ? 'is-current' : ''}">
        <rect x="${padL + slot * i}" y="${padT - 20}" width="${slot}" height="${H - padT + 20}" class="ch-hit"><title>${U.esc(d.title || `${d.label} : ${fmt(d.value)}`)}</title></rect>
        ${path ? `<path d="${path}" class="ch-fill"/>` : ''}
        ${d.current || d.showValue ? `<text x="${x + bw / 2}" y="${top - 7}" text-anchor="middle" class="ch-val">${U.esc(fmt(d.value))}</text>` : ''}
        <text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle" class="ch-lab">${U.esc(d.label)}</text></g>`;
    }).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${U.esc(ariaLabel)}"><line x1="${padL}" x2="${W - padR}" y1="${H - padB}" y2="${H - padB}" class="ch-axis"/>${bars}</svg>`;
  };

  // Courbe de poids : points des pesées (contexte) + moyenne sur 7 jours (série) + objectif (ligne pointillée).
  C.weight = (series, goal, { height = 220 } = {}) => {
    if (series.length < 2) return '';
    const W = 560, H = height, padL = 40, padR = 64, padT = 14, padB = 26;
    const d0 = series[0].date, d1 = series[series.length - 1].date;
    const span = Math.max(1, U.diffDays(d0, d1));
    const vals = series.map((s) => s.kg).concat(goal ? [goal] : []);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    const pad = Math.max(0.5, (hi - lo) * 0.15); lo = Math.floor((lo - pad) * 2) / 2; hi = Math.ceil((hi + pad) * 2) / 2;
    const x = (d) => padL + (W - padL - padR) * (U.diffDays(d0, d) / span);
    const y = (v) => padT + (H - padT - padB) * (1 - (v - lo) / (hi - lo));
    const ticks = [lo, (lo + hi) / 2, hi];
    const grid = ticks.map((t) => `<line x1="${padL}" x2="${W - padR}" y1="${y(t)}" y2="${y(t)}" class="ch-grid"/><text x="${padL - 6}" y="${y(t) + 4}" text-anchor="end" class="ch-lab">${fmtNum(t)}</text>`).join('');
    const line = series.filter((s) => s.avg != null).map((s, i) => `${i ? 'L' : 'M'}${x(s.date).toFixed(1)},${y(s.avg).toFixed(1)}`).join(' ');
    const last = series[series.length - 1];
    const dots = series.map((s) => `<g class="ch-pt" data-tip="${U.esc(U.fmtShort(s.date))} : ${fmtNum(s.kg)} kg${s.avg != null ? ` (moyenne ${fmtNum(s.avg)})` : ''}" tabindex="0"><circle cx="${x(s.date)}" cy="${y(s.kg)}" r="10" class="ch-hit"><title>${U.esc(U.fmtDM(s.date))} : ${fmtNum(s.kg)} kg${s.avg != null ? ` · moyenne 7 jours ${fmtNum(s.avg)} kg` : ''}</title></circle><circle cx="${x(s.date)}" cy="${y(s.kg)}" r="4" class="ch-dot"/></g>`).join('');
    const goalLine = goal && goal >= lo && goal <= hi ? `<line x1="${padL}" x2="${W - padR}" y1="${y(goal)}" y2="${y(goal)}" class="ch-goal"/><text x="${W - padR + 6}" y="${y(goal) + 4}" class="ch-lab">Objectif</text>` : '';
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Courbe de poids du ${U.esc(U.fmtDM(d0))} au ${U.esc(U.fmtDM(d1))}">
      ${grid}${goalLine}${dots}
      <path d="${line}" class="ch-line"/>
      ${last.avg != null ? `<circle cx="${x(last.date)}" cy="${y(last.avg)}" r="4.5" class="ch-end"/><text x="${x(last.date) + 8}" y="${y(last.avg) - 8}" class="ch-val">${fmtNum(last.avg)}</text>` : ''}
      <text x="${padL}" y="${H - 6}" class="ch-lab">${U.esc(U.fmtDM(d0))}</text><text x="${W - padR}" y="${H - 6}" text-anchor="end" class="ch-lab">${U.esc(U.fmtDM(d1))}</text>
    </svg>`;
  };
  QG.charts = C;
})(window.QG);
