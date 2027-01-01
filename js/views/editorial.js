/* Mon QG — Freya › Les réseaux : calendrier éditorial sur 3 semaines glissantes.
   Rien n'est publié par l'application, et une publication n'est validée que par un clic explicite de l’utilisatrice. */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store, E = QG.editorial;
  const fmtLabel = (v) => (S.POST_FORMATS.find((f) => f.value === v) || {}).label || '';
  const stepLabel = (v) => (S.POST_STEPS.find((f) => f.value === v) || {}).label || '';
  const stepIdx = (v) => Math.max(0, S.POST_STEPS.findIndex((f) => f.value === v));
  const lines = (txt) => String(txt || '').split(/\n+/).map((x) => x.trim()).filter(Boolean);

  const badge = (st, p) => {
    if (p.validated) return `<span class="chip chip-ok">${ui.icon('check', 'ic-inline')}Validée</span>`;
    const late = p.date <= U.addDays(U.today(), st.settings.editorial.validateDaysBefore);
    return `<span class="chip ${late ? 'chip-late' : 'chip-soon'}">À valider${late ? '' : ` avant le ${U.esc(U.fmtDM(E.deadline(st, p)))}`}</span>`;
  };

  const tile = (st, s, today) => {
    const past = s.date < today;
    const head = `<span class="slot-day">${U.esc(U.cap(U.fmtShort(s.date)))}</span><span class="slot-theme">${U.esc(s.theme)}</span>`;
    if (!s.post) {
      return `<div class="slot slot-empty ${past ? 'is-past' : ''}">${head}
        ${past ? '<span class="muted small">Rien de prévu</span>' : `<button type="button" class="slot-add" data-action="post-new" data-date="${s.date}">${ui.icon('plus')}Ajouter une publication</button>
          ${E.ideas(st).length ? `<button type="button" class="slot-pick" data-action="slot-pick" data-date="${s.date}" data-theme="${U.esc(s.theme)}">${ui.icon('sparkle')}Piocher une idée (${E.ideas(st).length})</button>` : ''}`}</div>`;
    }
    return postTile(st, s.post, head, past);
  };
  const postTile = (st, p, head, past) => {
    const shots = (p.shots || []).length;
    const tasks = S.postTasks(p.id); const tDone = tasks.filter((t) => t.status === 'terminee').length;
    const today = U.today();
    return `<div class="slot ${p.validated ? 'is-validated' : ''} ${p.posted ? 'is-posted' : ''} ${past ? 'is-past' : ''}">${head}
      <button type="button" class="slot-title" data-action="post-edit" data-id="${p.id}">${U.esc(p.subject || 'Sans sujet')}</button>
      <div class="slot-meta">${p.format ? `<span class="chip chip-soft">${U.esc(fmtLabel(p.format))}</span>` : ''}
        <span class="prep-steps" title="Préparation : ${U.esc(stepLabel(p.prep))}">${S.POST_STEPS.map((x, i) => `<i class="${i <= stepIdx(p.prep) ? 'on' : ''}"></i>`).join('')}</span>
        <span class="small muted">${U.esc(stepLabel(p.prep))}</span>${ui.demoBadge(p)}</div>
      <div class="slot-shoot">${p.posted ? '' : `<button type="button" class="shoot-btn ${p.shootDate ? 'is-set' : ''}" data-action="post-shoot" data-id="${p.id}">${ui.icon('photo')}${p.shootDate ? `${E.shootLabel(p)} ${U.esc(U.fmtShort(p.shootDate))}` : `${E.shootLabel(p)} le…`}</button>`}</div>
      <div class="slot-foot">${badge(st, p)}
        ${shots ? `<span class="small muted">${U.plural(shots, 'plan')}</span>` : ''}
        ${tasks.length ? `<span class="small muted">tâches ${tDone}/${tasks.length}</span>` : ''}
        ${p.posted ? `<span class="chip chip-posted">${ui.icon('check', 'ic-inline')}Publié le ${U.esc(U.fmtShort(p.date))}</span>`
          : p.date <= today ? `<button type="button" class="btn btn-primary btn-sm" data-action="post-posted" data-id="${p.id}" title="Je l’ai publié aujourd’hui">${ui.icon('check')}Publié aujourd’hui</button>`
          : p.validated ? '' : `<button type="button" class="btn btn-soft btn-sm" data-action="post-validate" data-id="${p.id}">Je valide</button>`}</div>
    </div>`;
  };

  const checkCard = (st, today) => {
    const alerts = E.check(st, today);
    const isThu = E.isCheckDay(st, today);
    let nextThu = today; while (!E.isCheckDay(st, nextThu)) nextThu = U.addDays(nextThu, 1);
    const ico = { late: 'alert', warn: 'flag', info: 'info' };
    return `<section class="card ed-check ${isThu ? 'is-today' : ''}">
      <header class="card-head"><h2>${ui.icon('check')}Contrôle du jeudi</h2><span class="muted small">${isThu ? 'C’est aujourd’hui' : `Prochain : ${U.esc(U.fmtShort(nextThu))}`}</span></header>
      ${alerts.length ? `<ul class="mini-list ed-alerts">${alerts.slice(0, 8).map((a) => `<li class="lvl-${a.level}">${ui.icon(ico[a.level], 'ic-inline')}${a.postId ? `<button type="button" class="link-btn" data-action="post-edit" data-id="${a.postId}">${U.esc(a.text)}</button>` : `<span>${U.esc(a.text)}</span>`}</li>`).join('')}</ul>
        ${alerts.length > 8 ? `<p class="muted small">… et ${alerts.length - 8} autre(s).</p>` : ''}`
        : `<p class="ed-ok">${ui.icon('check', 'ic-inline')}Tout est prêt et validé pour les 2 prochaines semaines.</p>`}
      <p class="field-hint">Règle : chaque publication est prête et validée par toi au moins ${st.settings.editorial.validateDaysBefore} jours avant sa date. Mon QG ne publie jamais rien.</p>
    </section>`;
  };

  QG.spaceExtras = QG.spaceExtras || {};
  QG.spaceExtras['freya-reseaux'] = () => {
    const st = S.state; const today = U.today();
    const weeks = E.weeks(st, today);
    return `
      <div class="ed-toolbar">
        <button type="button" class="btn btn-primary" data-action="post-new">${ui.icon('plus')}Nouvelle publication</button>
        <button type="button" class="btn btn-soft" data-action="ed-prompt">${ui.icon('copy')}Consigne pour mon IA</button>
        ${QG.instaButton()}
        <button type="button" class="btn btn-soft" data-action="ed-paste">${ui.icon('upload')}Coller une réponse de ChatGPT / Claude</button>
        <button type="button" class="btn btn-soft" data-action="ed-rhythm">${ui.icon('settings')}Rythme</button>
        <button type="button" class="btn btn-ghost" data-action="ed-unplan-all">${ui.icon('repeat')}Tout remettre en idées</button>
      </div>
      ${checkCard(st, today)}
      ${weeks.map((w) => `<section class="card ed-week">
        <header class="card-head"><h2>Semaine ${w.n} <span class="ed-week-dates">du ${U.esc(U.fmtDM(w.monday))} au ${U.esc(U.fmtDM(w.sunday))}</span></h2>
          <span class="ed-week-tools"><button type="button" class="btn btn-soft btn-sm" data-action="post-extra" data-monday="${w.monday}">${ui.icon('plus')}Une publication en plus</button>
          <span class="chip ${w.n <= 2 ? 'chip-soft' : 'chip-soon'}">${w.role}</span></span></header>
        <div class="slots" style="--n:${Math.max(1, Math.min(4, w.slots.length))}">${w.slots.map((s) => tile(st, s, today)).join('')}</div>
        ${w.extra.length ? `<p class="sub-title small">En plus cette semaine</p><div class="slots" style="--n:${Math.max(2, Math.min(4, w.slots.length))}">${w.extra.map((p) => postTile(st, p, `<span class="slot-day">${U.esc(U.cap(U.fmtShort(p.date)))}</span><span class="slot-theme">en plus</span>`, p.date < today)).join('')}</div>` : ''}
        ${w.carrousels > 2 ? `<p class="hint-box hint-warn">${ui.icon('alert')}<span>${w.carrousels} carrousels cette semaine : 2 au maximum.</span></p>` : ''}
      </section>`).join('')}
      ${bankCard(st)}
      ${publishedCard(st, today)}`;
  };

  // ---- Banque d'idées : on note sans date, on place plus tard ----
  const themes = (st) => [...new Set(st.settings.editorial.rhythm.map((r) => r.theme).filter(Boolean))];
  const themeTone = (st, theme) => { const i = themes(st).findIndex((t) => U.norm(t) === U.norm(theme || '')); return i < 0 ? 'x' : String(i % 4); };
  const ideaCard = (st, p) => `<li class="idea tone-${themeTone(st, p.theme)}">
      <button type="button" class="idea-title" data-action="post-edit" data-id="${p.id}">${U.esc(p.subject || 'Sans sujet')}</button>
      <span class="idea-meta">${QG.instaLink(p.link)}${p.format ? `<span class="chip chip-soft">${U.esc(fmtLabel(p.format))}</span>` : ''}${p.variantOf ? `<span class="chip chip-win">${ui.icon('star', 'ic-inline')}variante</span>` : ''}${ui.demoBadge(p)}</span>
      <span class="idea-btns">${p.posted ? '' : `<button type="button" class="shoot-btn ${p.shootDate ? 'is-set' : ''}" data-action="post-shoot" data-id="${p.id}">${ui.icon('photo')}${p.shootDate ? `${E.shootLabel(p)} ${U.esc(U.fmtShort(p.shootDate))}` : `${E.shootLabel(p)} le…`}</button>`}<button type="button" class="btn btn-soft btn-sm idea-place" data-action="idea-place" data-id="${p.id}">${ui.icon('calendar')}Placer</button>
      <button type="button" class="btn btn-ghost btn-sm" data-action="idea-done" data-id="${p.id}" title="Déjà postée, ou je ne veux plus la voir">${ui.icon('check')}Déjà fait</button></span>
    </li>`;
  const bankCard = (st) => {
    const ideas = E.ideas(st); const th = themes(st);
    const groups = th.map((t) => ({ t, list: ideas.filter((p) => U.norm(p.theme) === U.norm(t)) }));
    const other = ideas.filter((p) => !th.some((t) => U.norm(t) === U.norm(p.theme)));
    if (other.length) groups.push({ t: 'Sans thème', list: other, other: true });
    return `<section class="card ed-bank" id="banque-idees">
      <header class="card-head"><h2>${ui.icon('sparkle')}Banque d’idées</h2><span class="chip chip-soft">${U.plural(ideas.length, 'idée')}</span></header>
      <form class="idea-add" data-idea-form>
        <input type="text" name="subject" placeholder="Une idée de post ? Note-la ici, sans date" autocomplete="off" aria-label="Nouvelle idée">
        <div class="idea-themes">${ui.chipRadios('theme', th.map((t) => ({ value: t, label: t })), null, 'Thème')}</div>
        <button type="submit" class="btn btn-primary btn-sm">${ui.icon('plus')}Ajouter</button>
      </form>
      ${ideas.length ? `<div class="idea-groups">${groups.filter((g) => g.list.length || !g.other).map((g) => `<div class="idea-group">
          <p class="idea-group-title tone-${g.other ? 'x' : themeTone(st, g.t)}">${U.esc(g.t)} <span class="muted small">${g.list.length}</span></p>
          ${g.list.length ? `<ul class="ideas">${g.list.map((p) => ideaCard(st, p)).join('')}</ul>` : '<p class="muted small">Pas encore d’idée.</p>'}
        </div>`).join('')}</div>`
        : '<p class="muted">Note tes idées dès qu’elles te viennent, sans te soucier de la date. Tu les places ensuite sur un mercredi ou un vendredi avec « Placer », ou depuis un créneau vide avec « Piocher une idée ».</p>'}
      ${(() => { const done = E.doneIdeas(st); return done.length ? `<details class="idea-done-list"><summary>Déjà faites ou masquées (${done.length})</summary>
        <ul class="mini-list">${done.map((p) => `<li><span class="muted">${U.esc(p.subject || 'Sans sujet')}</span><button type="button" class="btn-link small" data-action="idea-undone" data-id="${p.id}">Remettre dans la banque</button></li>`).join('')}</ul></details>` : ''; })()}
    </section>`;
  };

  // ---- Déjà publiées : « Ça a bien marché » et variantes ----
  const publishedCard = (st, today) => {
    const pub = E.published(st, today).slice(0, 10);
    const wins = E.winners(st);
    if (!pub.length && !wins.length) return '';
    const row = (p) => `<li class="pub-row ${p.winner ? 'is-win' : ''}">
        <span class="mini-time">${U.esc(U.fmtDM(p.date))}</span>
        <button type="button" class="link-btn" data-action="post-edit" data-id="${p.id}">${U.esc(p.subject || 'Sans sujet')}</button>
        <span class="pub-actions">
          <button type="button" class="win-btn ${p.winner ? 'is-on' : ''}" data-action="post-winner" data-id="${p.id}" aria-pressed="${!!p.winner}">${ui.icon('star')}${p.winner ? 'A bien marché' : 'Ça a bien marché ?'}</button>
          ${p.winner ? `<button type="button" class="btn btn-soft btn-sm" data-action="post-variant" data-id="${p.id}">${ui.icon('repeat')}En refaire une variante</button>` : ''}
        </span></li>`;
    return `<section class="card ed-published">
      <header class="card-head"><h2>${ui.icon('star')}Ce qui a bien marché</h2></header>
      ${wins.length ? `<ul class="mini-list pub-list">${wins.map(row).join('')}</ul>` : '<p class="muted small">Quand un post marche bien (vues, messages, réservations), touche l’étoile : tu pourras en refaire une variante en un clic.</p>'}
      ${pub.filter((p) => !p.winner).length ? `<p class="sub-title small">Publiées ces 2 derniers mois</p><ul class="mini-list pub-list">${pub.filter((p) => !p.winner).map(row).join('')}</ul>` : ''}
    </section>`;
  };

  // ---- Fiche publication ----
  QG.postEditor = {
    open(id, preset = {}) {
      const st = S.state; const today = U.today();
      const isNew = !id;
      const p = isNew ? S.normPost(Object.assign({ date: preset.idea ? null : preset.date || nextFreeSlot(st, today) }, preset)) : U.clone(S.post(id));
      delete p.idea;
      if (!p) return;
      const hasTasks = !isNew && S.postTasks(p.id).length > 0;
      const carCount = (d) => E.weeks(st, U.startOfWeek(d))[0].carrousels;
      const body = `<form class="form-grid post-form" id="post-form">
          <label class="field"><span class="field-label">Date de publication</span><input type="date" name="date" value="${p.date || ''}">
            <span class="field-hint" data-theme-hint></span></label>
          <label class="field"><span class="field-label">Sujet *</span><input type="text" name="subject" value="${U.esc(p.subject)}" placeholder="Ex. : les 3 erreurs de limage" autocomplete="off" required></label>
          <div class="field span-2" data-theme-field><span class="field-label">Thème</span>${ui.chipRadios('theme', themes(st).map((t) => ({ value: t, label: t })), p.theme || null, 'Thème')}</div>
          <div class="field span-2"><span class="field-label">Format</span>${ui.chipRadios('format', S.POST_FORMATS, p.format, 'Format')}<span class="field-hint" data-car-hint></span></div>
          <label class="field span-2"><span class="field-label">Script</span><textarea name="script" rows="5" placeholder="Accroche, déroulé, phrase de fin…">${U.esc(p.script)}</textarea></label>
          <label class="field"><span class="field-label">Plans à filmer <small class="muted">(un par ligne)</small></span><textarea name="shots" rows="4" placeholder="Gros plan sur la lime&#10;Avant / après">${U.esc((p.shots || []).join('\n'))}</textarea></label>
          <label class="field"><span class="field-label">Tâches de montage <small class="muted">(une par ligne)</small></span><textarea name="editing" rows="4" placeholder="Couper les silences&#10;Sous-titres">${U.esc((p.editing || []).join('\n'))}</textarea></label>
          <label class="field"><span class="field-label">Matériel nécessaire</span><input type="text" name="equipment" value="${U.esc(p.equipment)}" placeholder="Ex. : trépied, lampe annulaire" autocomplete="off"></label>
          <label class="field"><span class="field-label">Couverture</span><input type="text" name="cover" value="${U.esc(p.cover)}" placeholder="Ex. : photo avant/après + titre" autocomplete="off"></label>
          <label class="field span-2"><span class="field-label">Légende</span><textarea name="caption" rows="3">${U.esc(p.caption)}</textarea></label>
          <label class="field"><span class="field-label">Je filme / photographie le</span><input type="date" name="shootDate" value="${p.shootDate || ''}">
            <span class="field-hint">La tâche apparaît ce jour-là dans mon agenda.</span></label>
          <div class="field span-2"><span class="field-label">Où en est la préparation ?</span>${ui.chipRadios('prep', S.POST_STEPS, p.prep, 'Préparation')}</div>
          <label class="check span-2"><input type="checkbox" name="withTasks" ${isNew || hasTasks ? 'checked' : ''}><span>Mettre les tâches de préparation dans mon programme <small class="muted">(tournage, montage, légende ; jamais le lundi ; à finir avant J-${st.settings.editorial.validateDaysBefore})</small></span></label>
          <label class="check span-2 posted-box"><input type="checkbox" name="posted" ${p.posted ? 'checked' : ''}><span><strong>C’est publié</strong> <small class="muted">à la date de publication ci-dessus : publiée un autre jour que prévu, change simplement la date.</small></span></label>
          <div class="span-2 validate-box ${p.validated ? 'is-on' : ''}">
            <label class="check"><input type="checkbox" name="validated" ${p.validated ? 'checked' : ''}><span><strong>Je valide cette publication</strong>${p.validated && p.validatedAt ? ` <small class="muted">(validée le ${U.esc(U.fmtDMY(p.validatedAt.slice(0, 10)))})</small>` : ''}</span></label>
            <span class="field-hint">Seulement quand elle est finie et qu’elle te convient. Rien n’est validé à ta place, et Mon QG ne publie jamais rien.</span>
          </div>
          <label class="field span-2"><span class="field-label">Notes</span><textarea name="notes" rows="2">${U.esc(p.notes)}</textarea></label>
        </form>`;
      const actions = [];
      if (!isNew) actions.push({ label: 'Supprimer', kind: 'danger-ghost', run: () => {
        setTimeout(() => ui.confirm({ title: 'Supprimer cette publication ?', message: `« ${U.esc(p.subject || 'Sans sujet')} » et ses tâches de préparation non terminées seront supprimées.`, danger: true, confirmLabel: 'Supprimer',
          onConfirm: () => { S.deletePost(p.id); S.commit(); ui.toast('Publication supprimée', 'success'); } }), 10);
      } });
      actions.push({ label: 'Annuler' });
      actions.push({ label: 'Enregistrer', kind: 'primary', run: (m) => {
        const d = ui.formData(m.querySelector('form'));
        const date = U.isISODate(d.date || '') ? d.date : null;
        if (!d.subject.trim()) { ui.toast('Le sujet est obligatoire.', 'error'); return false; }
        const patch = { date, shootDate: U.isISODate(d.shootDate || '') ? d.shootDate : null, theme: (date && E.themeOf(st, date)) || d.theme || p.theme || (p.date ? E.themeOf(st, p.date) : '') || '', posted: !!(d.posted && date), postedAt: d.posted && date ? (p.postedAt || new Date().toISOString()) : null, subject: d.subject.trim(), format: d.format || null, script: d.script, shots: lines(d.shots), editing: lines(d.editing),
          equipment: d.equipment.trim(), cover: d.cover.trim(), caption: d.caption, prep: d.prep || 'idee', notes: d.notes, updatedAt: new Date().toISOString() };
        if (d.validated && !p.validated) { patch.validated = true; patch.validatedAt = new Date().toISOString(); }
        if (!d.validated) { patch.validated = false; patch.validatedAt = null; }
        let saved;
        if (isNew) { saved = S.normPost(Object.assign(patch, { id: U.uid('po') })); S.state.posts.push(saved); }
        else { saved = Object.assign(S.post(p.id), patch); }
        if ((d.withTasks && date) || (saved.shootDate && !date)) S.syncPostTasks(saved);
        S.commit();
        ui.toast(!date ? (isNew ? 'Idée ajoutée à la banque d’idées' : 'Idée enregistrée') : isNew ? 'Publication ajoutée' : 'Publication enregistrée', 'success');
        return true;
      } });
      ui.modal({ title: isNew ? (p.date ? 'Nouvelle publication' : 'Nouvelle idée') : (p.date ? 'Publication' : 'Idée de publication'), body, actions, wide: true, onMount: (m) => {
        const f = m.querySelector('form');
        const sync = () => {
          const dt = f.date.value;
          m.querySelector('[data-theme-hint]').textContent = U.isISODate(dt) ? (E.themeOf(st, dt) ? 'Thème du jour : ' + E.themeOf(st, dt) : 'Hors rythme (pas un jour de publication habituel)') : 'Sans date, elle reste dans ta banque d’idées.';
          m.querySelector('[data-theme-field]').hidden = U.isISODate(dt) && !!E.themeOf(st, dt);
          const car = f.querySelector('input[name=format][value=carrousel]').checked;
          const n = U.isISODate(dt) ? carCount(dt) - (p.format === 'carrousel' && p.date && U.startOfWeek(p.date) === U.startOfWeek(dt) && !isNew ? 1 : 0) + (car ? 1 : 0) : 0;
          m.querySelector('[data-car-hint]').textContent = car && n > 2 ? `Attention : ce serait le ${n}e carrousel de la semaine (2 maximum).` : '';
        };
        f.addEventListener('change', sync); f.date.addEventListener('input', sync); sync();
      } });
    }
  };
  const nextFreeSlot = (st, today) => {
    for (const w of E.weeks(st, today)) for (const s of w.slots) if (!s.post && s.date >= today) return s.date;
    return today;
  };

  QG.actions['post-new'] = (el) => QG.postEditor.open(null, el && el.dataset.date ? { date: el.dataset.date } : {});
  QG.actions['post-edit'] = (el) => QG.postEditor.open(el.dataset.id);
  // Publication en plus dans une semaine : premier jour libre (à partir d'aujourd'hui, hors jours évités), modifiable dans la fiche.
  QG.actions['post-extra'] = (el) => {
    const st = S.state; const today = U.today(); const mon = el.dataset.monday; const avoid = st.settings.editorial.avoidWeekdays || [];
    const days = [0, 1, 2, 3, 4, 5, 6].map((i) => U.addDays(mon, i)).filter((d) => d >= today);
    const free = days.find((d) => !avoid.includes(U.weekday(d)) && !st.posts.some((p) => p.date === d)) || days[0] || mon;
    QG.postEditor.open(null, { date: free });
  };
  // Publié aujourd'hui : la date devient aujourd'hui (ex. le post du mercredi publié le jeudi), le créneau reste le même grâce au thème.
  QG.actions['post-posted'] = (el) => {
    const p = S.post(el.dataset.id); if (!p) return; const prev = { date: p.date, posted: p.posted, postedAt: p.postedAt };
    const today = U.today(); if (!p.theme) p.theme = E.themeOf(S.state, p.date);
    p.date = today; p.posted = true; p.postedAt = new Date().toISOString(); S.commit();
    ui.toast('Publié aujourd’hui', 'success', { label: 'Annuler', run: () => { Object.assign(p, prev); S.commit(); } });
  };
  // Jour de tournage en un clic : la tâche « Filmer / Photos » se place ce jour-là dans l'agenda.
  QG.actions['post-shoot'] = (el) => {
    const p = S.post(el.dataset.id); if (!p) return;
    const today = U.today(); const lab = E.shootLabel(p);
    const quick = [0, 1, 2, 3, 4, 5, 6].map((i) => U.addDays(today, i)).filter((d) => !(S.state.settings.editorial.avoidWeekdays || []).includes(U.weekday(d)) || d === today).slice(0, 6);
    const save = (date) => {
      p.shootDate = date; p.updatedAt = new Date().toISOString();
      if (date) S.syncPostTasks(p);
      else { const t = S.postTasks(p.id).find((x) => x.postKind === 'tournage' && x.status !== 'terminee'); if (t && !p.date) S.state.tasks = S.state.tasks.filter((x) => x.id !== t.id); }
      S.commit();
      ui.toast(date ? `${lab} : ajouté à ton agenda le ${U.fmtShort(date)}` : 'Jour de tournage retiré', 'success');
    };
    ui.modal({ title: `${lab === 'Photos' ? 'Prendre les photos' : 'Filmer'} : ${p.subject || 'publication'}`, body: `
      <p class="muted small">Choisis le jour où tu sais que tu pourras le faire : la tâche apparaîtra ce jour-là dans ton agenda, avec la liste des plans.</p>
      <div class="shoot-quick">${quick.map((d) => `<button type="button" class="shoot-day ${p.shootDate === d ? 'on' : ''}" data-d="${d}"><small>${d === today ? 'Aujourd’hui' : d === U.addDays(today, 1) ? 'Demain' : U.esc(U.cap(U.fmtShort(d).split(' ')[0]))}</small><b>${+d.slice(8)}</b></button>`).join('')}</div>
      <label class="field"><span class="field-label">Ou une autre date</span><input type="date" name="d" value="${p.shootDate || ''}"></label>`,
      actions: [].concat(p.shootDate ? [{ label: 'Retirer', kind: 'danger-ghost', run: () => { save(null); return true; } }] : [], [{ label: 'Annuler' },
        { label: 'Enregistrer', kind: 'primary', run: (m) => { const d = m.querySelector('[name=d]').value; if (!U.isISODate(d)) { ui.toast('Choisis un jour.', 'error'); return false; } save(d); return true; } }]),
      onMount: (m) => m.querySelectorAll('.shoot-day').forEach((b) => b.addEventListener('click', () => { ui.closeModal(); save(b.dataset.d); })) });
  };
  QG.actions['idea-done'] = (el) => {
    const p = S.post(el.dataset.id); if (!p) return; p.archived = true; p.archivedAt = new Date().toISOString(); S.commit();
    ui.toast('Idée rangée dans « Déjà faites »', 'success', { label: 'Annuler', run: () => { p.archived = false; S.commit(); } });
  };
  QG.actions['idea-undone'] = (el) => { const p = S.post(el.dataset.id); if (!p) return; p.archived = false; S.commit(); ui.toast('Idée remise dans la banque', 'success'); };

  // Placer une idée sur une date : gros boutons pour les prochains créneaux libres, ou une autre date.
  const placeIdea = (p, date) => {
    p.date = date; if (!p.theme) p.theme = E.themeOf(S.state, date); p.updatedAt = new Date().toISOString();
    S.syncPostTasks(p); S.commit();
    ui.toast(`« ${p.subject} » placée le ${U.fmtShort(date)}. Ses tâches de préparation sont dans ton programme.`, 'success');
  };
  // Vide le planning : chaque publication à venir (aujourd'hui compris) redevient une idée sans date, avec son contenu.
  // Les publications passées restent (historique, « ça a bien marché »). Les tâches de préparation non faites sont retirées.
  QG.actions['ed-unplan-all'] = () => {
    const st = S.state; const today = U.today();
    const list = st.posts.filter((p) => p.date && p.date >= today);
    if (!list.length) { ui.toast('Rien de planifié à venir.'); return; }
    const nVal = list.filter((p) => p.validated).length;
    ui.confirm({ title: 'Remettre tout le planning dans la banque d’idées ?',
      message: `${list.length} publication${list.length > 1 ? 's' : ''} à venir redeviennent des idées sans date${nVal ? `, dont ${nVal} validée${nVal > 1 ? 's' : ''} (la validation sera à refaire en la replaçant)` : ''}. Leur sujet, script, plans et légende sont conservés. Les tâches de préparation pas encore faites sont retirées ; les publications passées ne bougent pas.`,
      confirmLabel: 'Tout remettre en idées',
      onConfirm: () => {
        list.forEach((p) => {
          p.theme = p.theme || E.themeOf(st, p.date);
          p.date = null; p.validated = false; p.validatedAt = null; p.updatedAt = new Date().toISOString();
          st.tasks = st.tasks.filter((t) => !(t.postId === p.id && t.status !== 'terminee'));
        });
        S.commit(); ui.toast(`${list.length} idée${list.length > 1 ? 's' : ''} dans la banque`, 'success');
      } });
  };

  QG.actions['idea-place'] = (el) => {
    const st = S.state; const p = S.post(el.dataset.id); if (!p) return;
    const slots = E.freeSlots(st, U.today(), p.theme).slice(0, 6);
    ui.modal({ title: 'Placer cette idée', body: `<p class="lead-text">« ${U.esc(p.subject)} »</p>
        ${slots.length ? `<div class="place-grid">${slots.map((sl) => `<button type="button" class="place-btn ${U.norm(sl.theme) === U.norm(p.theme || '') ? 'is-match' : ''}" data-d="${sl.date}">
          <span class="place-day">${U.esc(U.cap(U.fmtShort(sl.date)))}</span><span class="place-theme">${U.esc(sl.theme)}</span><span class="small muted">semaine ${sl.week}</span></button>`).join('')}</div>`
          : '<p class="muted">Aucun créneau libre sur les 3 prochaines semaines.</p>'}
        <label class="field" style="margin-top:1rem"><span class="field-label">Ou une autre date</span><input type="date" name="other" min="${U.today()}"></label>`,
      onMount: (m) => m.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => { ui.closeModal(); placeIdea(p, b.dataset.d); })),
      actions: [{ label: 'Annuler' }, { label: 'Placer à cette date', kind: 'primary', run: (m) => {
        const d = m.querySelector('[name=other]').value; if (!U.isISODate(d)) { ui.toast('Choisis un créneau ou une date.', 'error'); return false; }
        placeIdea(p, d); return true; } }] });
  };
  QG.actions['slot-pick'] = (el) => {
    const st = S.state; const date = el.dataset.date; const theme = el.dataset.theme || '';
    const ideas = E.ideas(st).slice().sort((a, b) => (U.norm(b.theme) === U.norm(theme)) - (U.norm(a.theme) === U.norm(theme)));
    ui.modal({ title: `Piocher une idée pour ${U.fmtShort(date)}`, wide: true,
      body: `<p class="lead-text">Thème du jour : ${U.esc(theme || 'hors rythme')}. Les idées de ce thème sont en premier.</p>
        <div class="pick-list">${ideas.map((p, k) => {
          const shots = (p.shots || []).filter(Boolean); const edit = (p.editing || []).filter(Boolean);
          const has = p.script || shots.length || p.caption || p.notes || p.cover || p.equipment || edit.length;
          return `<details class="pick-idea ${U.norm(p.theme) === U.norm(theme) ? 'is-match' : ''}" ${k === 0 && ideas.length === 1 ? 'open' : ''}>
            <summary>${ui.icon('sparkle')}<span class="pick-t"><b>${U.esc(p.subject || 'Sans sujet')}</b>${p.format ? ` <span class="muted">· ${U.esc(fmtLabel(p.format))}</span>` : ''}</span><span class="pick-th">${U.esc(p.theme || 'sans thème')}</span>${ui.icon('chevronRight', 'pick-chev')}</summary>
            <div class="pick-body">
              ${p.script ? `<p class="pick-k">Script</p><p class="pick-script">${U.esc(p.script).replace(/\n/g, '<br>')}</p>` : ''}
              ${shots.length ? `<p class="pick-k">Plans à filmer</p><ul>${shots.map((x) => `<li>${U.esc(x)}</li>`).join('')}</ul>` : ''}
              ${p.equipment ? `<p class="pick-k">Matériel</p><p>${U.esc(p.equipment)}</p>` : ''}
              ${edit.length ? `<p class="pick-k">Montage</p><ul>${edit.map((x) => `<li>${U.esc(typeof x === 'string' ? x : x.title || '')}</li>`).join('')}</ul>` : ''}
              ${p.caption ? `<p class="pick-k">Légende</p><p>${U.esc(p.caption).replace(/\n/g, '<br>')}</p>` : ''}
              ${p.cover ? `<p class="pick-k">Couverture</p><p>${U.esc(p.cover)}</p>` : ''}
              ${p.notes ? `<p class="pick-k">Notes</p><p>${U.esc(p.notes).replace(/\n/g, '<br>')}</p>` : ''}
              ${has ? '' : '<p class="muted">Rien d’autre que le titre pour l’instant.</p>'}
              <button type="button" class="btn btn-primary btn-sm" data-id="${p.id}">${ui.icon('check')}Mettre celle-ci le ${U.esc(U.fmtShort(date))}</button>
            </div></details>`; }).join('')}</div>`,
      onMount: (m) => m.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => { const p = S.post(b.dataset.id); ui.closeModal(); if (p) placeIdea(p, date); })),
      actions: [{ label: 'Annuler' }] });
  };
  QG.actions['post-winner'] = (el) => {
    const p = S.post(el.dataset.id); if (!p) return;
    p.winner = !p.winner; p.winnerAt = p.winner ? new Date().toISOString() : null;
    S.commit();
    ui.toast(p.winner ? 'Noté : ce post a bien marché. Tu peux en refaire une variante.' : 'Retiré de « Ce qui a bien marché »');
  };
  QG.actions['post-variant'] = (el) => {
    const st = S.state; const src = S.post(el.dataset.id); if (!src) return;
    const v = S.normPost(Object.assign(E.variantOf(st, src), { id: U.uid('po') }));
    st.posts.push(v); S.commit();
    ui.toast('Variante ajoutée à ta banque d’idées : change l’accroche ou l’angle.', 'success');
    QG.postEditor.open(v.id);
  };
  // Ajout rapide dans la banque d'idées (le formulaire est dans la carte, géré par délégation).
  document.addEventListener('submit', (e) => {
    const f = e.target.closest && e.target.closest('[data-idea-form]'); if (!f) return;
    e.preventDefault();
    const subject = f.subject.value.trim();
    if (!subject) { ui.toast('Écris d’abord ton idée.', 'error'); f.subject.focus(); return; }
    const th = (f.querySelector('input[name=theme]:checked') || {}).value || '';
    S.state.posts.push(S.normPost({ id: U.uid('po'), date: null, subject, theme: th }));
    S.commit();
    ui.toast('Idée ajoutée à ta banque d’idées', 'success');
    setTimeout(() => { const i = document.querySelector('[data-idea-form] input[name=subject]'); if (i) i.focus(); }, 30);
  });
  QG.actions['post-validate'] = (el) => {
    const p = S.post(el.dataset.id); if (!p) return;
    const warn = stepIdx(p.prep) < stepIdx('pret') ? `<br><br>Elle est encore à l’étape « ${U.esc(stepLabel(p.prep))} ».` : '';
    ui.confirm({ title: 'Valider cette publication ?', message: `« ${U.esc(p.subject || 'Sans sujet')} » sera marquée comme validée par toi.${warn}`, confirmLabel: 'Je valide',
      onConfirm: () => { p.validated = true; p.validatedAt = new Date().toISOString(); if (stepIdx(p.prep) < stepIdx('pret') && !warn) p.prep = 'pret'; S.commit(); ui.toast('Publication validée', 'success'); } });
  };
  QG.actions['ed-paste'] = () => {
    ui.modal({ title: 'Coller une réponse de ChatGPT ou Claude', wide: true,
      body: `<p class="lead-text">Colle ici la réponse complète de ton IA : Mon QG y cherche le bloc de données, puis te montre un aperçu avant d’ajouter quoi que ce soit.</p>
        <label class="field"><span class="field-label">Réponse de l’IA</span><textarea name="paste" rows="10" placeholder='{"publications": [ … ]}  ou  {"menus": [ … ]}'></textarea></label>
        <p class="field-hint">La consigne à donner à ton IA est dans <a href="docs/format-import.html#publications" target="_blank" rel="noopener">Échanger avec ChatGPT et Claude</a>. Les publications importées arrivent toujours « à valider ».</p>`,
      actions: [{ label: 'Annuler' }, { label: 'Voir l’aperçu', kind: 'primary', run: (m) => {
        const txt = m.querySelector('[name=paste]').value; if (!txt.trim()) return false;
        setTimeout(() => QG.importDialog(txt, 'réponse collée'), 10); return true; } }] });
  };
  QG.actions['ed-rhythm'] = () => {
    const ed = S.state.settings.editorial;
    const dayOpts = U.WEEK_ORDER.map((d) => ({ value: d, label: U.cap(U.WEEKDAYS[d]) }));
    const row = (r) => `<div class="rhythm-row">
        <label class="field"><span class="field-label">Jour</span>${ui.select('wd', dayOpts, r.wd)}</label>
        <label class="field"><span class="field-label">Ou bien <small class="muted">(facultatif)</small></span>${ui.select('alt', [{ value: '', label: '—' }].concat(dayOpts), r.alt == null ? '' : r.alt)}</label>
        <label class="field rhythm-theme"><span class="field-label">Thème</span><input type="text" name="theme" value="${U.esc(r.theme || '')}" placeholder="Ex. : salon et clientèle locale"></label>
        <button type="button" class="icon-btn" data-rh-del aria-label="Retirer ce jour">${ui.icon('close')}</button></div>`;
    const body = `<form class="rhythm-form">
        <p class="muted">Un jour = une publication par semaine. Ajoute ou retire des jours quand tu veux.</p>
        <div class="rhythm-rows">${ed.rhythm.map(row).join('')}</div>
        <button type="button" class="btn btn-soft btn-sm" data-rh-add>${ui.icon('plus')}Ajouter un jour</button>
        <div class="form-grid" style="margin-top:1rem">
          ${ui.field('Validation au plus tard (jours avant)', `<input type="number" name="days" min="1" max="21" value="${ed.validateDaysBefore}">`)}
          <label class="check"><input type="checkbox" name="noMonday" ${(ed.avoidWeekdays || []).includes(1) ? 'checked' : ''}><span>Pas de préparation le lundi</span></label>
        </div></form>`;
    ui.modal({ title: 'Rythme de publication', body, wide: true,
      onMount: (m) => {
        const rows = m.querySelector('.rhythm-rows');
        m.querySelector('[data-rh-add]').addEventListener('click', () => { rows.insertAdjacentHTML('beforeend', row({ wd: 1, theme: '' })); });
        rows.addEventListener('click', (e) => { const b = e.target.closest('[data-rh-del]'); if (b) b.closest('.rhythm-row').remove(); });
      },
      actions: [{ label: 'Annuler' }, { label: 'Enregistrer', kind: 'primary', run: (m) => {
        const rh = [...m.querySelectorAll('.rhythm-row')].map((r) => {
          const wd = +r.querySelector('[name=wd]').value; const alt = r.querySelector('[name=alt]').value;
          const o = { wd, theme: r.querySelector('[name=theme]').value.trim() || 'Publication' };
          if (alt !== '' && +alt !== wd) o.alt = +alt;
          return o;
        }).sort((a, b) => U.WEEK_ORDER.indexOf(a.wd) - U.WEEK_ORDER.indexOf(b.wd));
        if (!rh.length) { ui.toast('Garde au moins un jour de publication.', 'error'); return false; }
        const days = rh.map((r) => r.wd); if (new Set(days).size !== days.length) { ui.toast('Un même jour apparaît deux fois.', 'error'); return false; }
        ed.rhythm = rh;
        const n = parseInt(m.querySelector('[name=days]').value, 10);
        ed.validateDaysBefore = Math.min(21, Math.max(1, n || 7));
        ed.avoidWeekdays = m.querySelector('[name=noMonday]').checked ? [1] : [];
        S.state.tasks.filter((t) => t.postId).forEach((t) => { t.avoidWeekdays = ed.avoidWeekdays.slice(); });
        S.commit(); ui.toast('Rythme enregistré', 'success'); return true;
      } }] });
  };

  // ---- Consigne à donner à ChatGPT / Claude (générée d'après le rythme réglé) ----
  E.prompt = (st) => {
    const ed = st.settings.editorial;
    const rh = ed.rhythm.map((r) => `- ${U.cap(U.WEEKDAYS[r.wd])}${r.alt != null ? ` (ou ${U.WEEKDAYS[r.alt]})` : ''} : ${r.theme}.`).join('\n');
    return `Quand je te demande un planning de publications, termine ta réponse par un bloc
de code JSON exactement dans ce format (je le colle dans mon application Mon QG) :

{
  "publications": [
    {
      "date": "AAAA-MM-JJ",
      "sujet": "…",
      "format": "reel | face caméra | démonstration | humour | réalisation cliente | carrousel",
      "script": "hook, déroulé complet, phrase de fin et appel à l'action",
      "plans": ["plan 1 à filmer", "plan 2 à filmer"],
      "materiel": "trépied, lampe…",
      "montage": ["tâche de montage 1", "tâche de montage 2"],
      "legende": "texte de la légende avec hashtags",
      "couverture": "idée de couverture"
    }
  ]
}

Rythme : ${U.plural(ed.rhythm.length, 'publication')} par semaine.
${rh}
L'humour et ma personnalité peuvent apparaître dans toutes les publications.
Varie les formats. Un carrousel par semaine au maximum.
Dates au format AAAA-MM-JJ. N'invente aucun fait sur mes clientes.
Un plan à filmer par élément de la liste « plans ».
Si je te demande seulement des idées (sans planning), mets "date": null et ajoute
"theme" avec l'un de mes thèmes : ${themes(st).join(' / ')}. Elles iront dans ma banque d'idées.${E.winners(st).length ? `

Mes publications qui ont bien marché (inspire-toi de ce qui a fonctionné) :
${E.winners(st).slice(0, 8).map((p) => `- ${U.fmtDMY(p.date)} : ${p.subject}${p.format ? ` (${fmtLabel(p.format).toLowerCase()})` : ''}`).join('\n')}` : ''}`;
  };
  const copyText = (txt, area) => {
    const done = () => ui.toast('Consigne copiée : colle-la dans ChatGPT ou Claude', 'success');
    const fallback = () => { area.focus(); area.select(); try { document.execCommand('copy'); done(); } catch (e) { ui.toast('Sélectionne le texte et copie-le (Cmd + C).', 'info'); } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, fallback); else fallback();
  };
  QG.actions['ed-prompt'] = () => {
    const txt = E.prompt(S.state);
    ui.modal({ title: 'Consigne pour mon IA', wide: true,
      body: `<p class="lead-text">À coller une fois dans ton projet ChatGPT ou Claude (ou au début d'une conversation). Elle suit ton rythme actuel.</p>
        <textarea class="prompt-box" rows="16" readonly>${U.esc(txt)}</textarea>
        <p class="field-hint">Ensuite, colle la réponse de l'IA avec « Coller une réponse de ChatGPT / Claude ».</p>`,
      actions: [{ label: 'Fermer' }, { label: 'Copier la consigne', kind: 'primary', run: (m) => { copyText(txt, m.querySelector('.prompt-box')); return false; } }] });
  };

  // ---- Accueil : publication du jour et contrôle du jeudi (seulement pour la personne qui gère les réseaux) ----
  QG.editorialHome = (who) => {
    const st = S.state; const today = U.today();
    if (who !== st.settings.editorial.ownerId) return '';
    const todays = E.postsOn(st, today);
    const isThu = E.isCheckDay(st, today);
    const urgent = E.check(st, today).filter((a) => a.level === 'late');
    if (!todays.length && !isThu && !urgent.length) return '';
    const alerts = isThu ? E.check(st, today).filter((a) => a.level !== 'info') : urgent;
    return `<section class="card ed-home">
      <header class="card-head"><h2>${ui.icon('sparkle')}${isThu ? 'Contrôle du jeudi' : 'Réseaux'}</h2><a class="btn-link" href="#/freya?onglet=reseaux">Calendrier</a></header>
      ${todays.map((p) => `<p class="ed-today">À publier aujourd’hui : <button type="button" class="link-btn" data-action="post-edit" data-id="${p.id}">${U.esc(p.subject || 'Sans sujet')}</button> ${p.validated ? '<span class="chip chip-ok">Validée</span>' : '<span class="chip chip-late">Pas validée</span>'}</p>`).join('')}
      ${alerts.length ? `<ul class="mini-list ed-alerts">${alerts.slice(0, 4).map((a) => `<li class="lvl-${a.level}">${a.postId ? `<button type="button" class="link-btn" data-action="post-edit" data-id="${a.postId}">${U.esc(a.text)}</button>` : U.esc(a.text)}</li>`).join('')}</ul>${alerts.length > 4 ? `<p class="muted small">… et ${alerts.length - 4} autre(s) dans le calendrier.</p>` : ''}`
        : isThu ? '<p class="ed-ok">Tout est prêt pour les 2 prochaines semaines.</p>' : ''}
    </section>`;
  };
})(window.QG);
