/* Mon QG — carte « Poubelle à négatif » : j'écris ce qui me pèse, je le jette dans la boîte, il ressort retourné.
   La phrase négative n'est jamais enregistrée. Seule la phrase positive peut être gardée (dans les phrases du vision board). */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store;
  const st = { out: null };   // { flip, boost, theme } : résultat affiché, en mémoire seulement

  const box = `<svg class="tb-svg" viewBox="0 0 160 130" aria-hidden="true">
      <defs><linearGradient id="tbF" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F9D9D3"/><stop offset="1" stop-color="#EDB8B4"/></linearGradient>
        <linearGradient id="tbS" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#E9A9A9"/><stop offset="1" stop-color="#DB9499"/></linearGradient></defs>
      <path d="M20 52 L80 70 L80 124 L20 104 Z" fill="url(#tbS)"/>
      <path d="M80 70 L140 52 L140 104 L80 124 Z" fill="url(#tbF)"/>
      <path d="M20 52 L80 34 L140 52 L80 70 Z" fill="#7A3F5E" opacity=".55"/>
      <g class="tb-flap tb-flap-l"><path d="M20 52 L80 70 L62 88 L2 68 Z" fill="#F4C7C1"/></g>
      <g class="tb-flap tb-flap-r"><path d="M140 52 L80 70 L98 88 L158 68 Z" fill="#F8D4CE"/></g>
      <g class="tb-flap tb-flap-b"><path d="M20 52 L80 34 L68 18 L10 36 Z" fill="#F1BDB8"/></g>
      <g class="tb-flap tb-flap-f"><path d="M140 52 L80 34 L92 18 L150 36 Z" fill="#F6CEC8"/></g>
      <text x="110" y="92" text-anchor="middle" transform="rotate(-17 110 92)" class="tb-label">NÉGATIF</text>
      <text x="110" y="104" text-anchor="middle" transform="rotate(-17 110 104)" class="tb-label tb-label-s">à jeter</text>
    </svg>`;

  QG.trashCard = (opts = {}) => {
    const o = st.out;
    return `<section class="trash ${opts.wide ? 'trash-wide' : ''}" aria-label="Poubelle à négatif">
      <div class="trash-box">${box}</div>
      <div class="trash-body">
        <p class="trash-k">Poubelle à négatif</p>
        ${o ? `<div class="trash-out" aria-live="polite">
            ${o.flip ? `<p class="trash-flip">« ${U.esc(o.flip)} »</p>` : ''}
            ${o.boost ? `<p class="trash-boost">${U.esc(o.boost)}</p>` : ''}
            <div class="trash-acts">
              ${o.flip ? `<button type="button" class="btn btn-primary btn-sm" data-action="trash-keep">${ui.icon('heart')}Garder dans mes phrases</button>` : ''}
              <button type="button" class="btn btn-soft btn-sm" data-action="trash-again">${ui.icon('refresh')}Une autre</button>
              <button type="button" class="btn-link" data-action="trash-reset">Jeter autre chose</button>
            </div></div>`
        : `<p class="trash-sub">Je l’écris tel quel, je le jette, il ressort retourné.</p>
          <textarea class="trash-in" rows="2" placeholder="Ex. : je me sens pas à la hauteur de mes ambitions, ça me frustre" aria-label="Ce qui me pèse"></textarea>
          <button type="button" class="trash-go" data-action="trash-throw">Mettre dans la boîte</button>`}
      </div>
    </section>`;
  };

  const rerender = (card) => { const fresh = document.createElement('div'); fresh.innerHTML = QG.trashCard({ wide: card.classList.contains('trash-wide') }); card.replaceWith(fresh.firstElementChild); };
  const V = () => (S.state.vision = S.state.vision || {});

  QG.actions['trash-throw'] = (el) => {
    const card = el.closest('.trash'); const ta = card.querySelector('.trash-in');
    const text = ta.value.trim();
    if (!text) { ui.toast('Écris d’abord ce qui te pèse.', 'error'); ta.focus(); return; }
    // Phrase simple : retournée telle quelle, avec une réponse du même sujet dessous.
    // Phrase longue : une vraie phrase écrite à l'avance sur le sujet repéré, puis une phrase boost.
    const R = QG.reframe; const theme = R.answerTheme(text); const flip = R.flip(text);
    const main = flip || R.answer(text);
    st.out = { flip: main, theme, src: text, simple: !!flip, boost: flip ? R.answer(text, main) : R.boost(V(), theme, main) };
    // La phrase s'envole dans la boîte, les rabats se ferment, puis la version retournée apparaît.
    const chip = document.createElement('span'); chip.className = 'trash-chip'; chip.textContent = text;
    const r1 = ta.getBoundingClientRect(), r2 = card.querySelector('.trash-box').getBoundingClientRect();
    chip.style.left = r1.left + 'px'; chip.style.top = r1.top + 'px'; chip.style.width = r1.width + 'px';
    chip.style.setProperty('--dx', (r2.left + r2.width / 2 - (r1.left + r1.width / 2)) + 'px');
    chip.style.setProperty('--dy', (r2.top + r2.height * .45 - (r1.top + r1.height / 2)) + 'px');
    document.body.appendChild(chip);
    ta.value = ''; card.classList.add('is-eating');
    const motionOff = document.documentElement.dataset.motion === 'off' || (document.documentElement.dataset.motion !== 'on' && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    setTimeout(() => { chip.remove(); rerender(card); }, motionOff ? 0 : 1250);
  };
  QG.actions['trash-again'] = (el) => {
    if (!st.out) return; const R = QG.reframe; const o = st.out;
    if (o.simple) o.boost = R.boost(V(), o.theme, o.boost);
    else { o.flip = R.answer(o.src, o.flip); o.boost = R.boost(V(), o.theme, o.flip); }
    rerender(el.closest('.trash'));
  };
  QG.actions['trash-reset'] = (el) => { st.out = null; const card = el.closest('.trash'); rerender(card); setTimeout(() => { const t = document.querySelector('.trash-in'); if (t) t.focus(); }, 30); };
  QG.actions['trash-keep'] = (el) => {
    if (!st.out || !st.out.flip) return;
    const v = V(); v.custom = v.custom || [];
    if (!v.custom.some((c) => c.text === st.out.flip)) v.custom.push({ id: U.uid('a'), text: st.out.flip, theme: st.out.theme });
    S.commit({ silent: true }); ui.toast('Gardée : elle reviendra dans tes phrases du jour', 'success');
    el.disabled = true; el.textContent = 'Gardée';
  };
  // Entrée = jeter (Maj+Entrée pour aller à la ligne)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && e.target.classList && e.target.classList.contains('trash-in')) {
      e.preventDefault(); QG.actions['trash-throw'](e.target);
    }
  });
})(window.QG);
