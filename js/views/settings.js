/* Mon QG — réglages, sauvegarde, restauration, import et données fictives. */
(function (QG) {
  'use strict';
  const U = QG.U, ui = QG.ui, S = QG.store;
  QG.VERSION = '3.29 (hors vacances scolaires)';

  const section = (id, title, icon, content, intro = '') => `
    <section class="card settings-card" id="${id}">
      <header class="card-head"><h2>${ui.icon(icon)}${title}</h2></header>
      ${intro ? `<p class="muted">${intro}</p>` : ''}
      ${content}
    </section>`;

  QG.actions['sync-now'] = () => { QG.sync.pushNow(); ui.toast('Envoi lancé', 'success'); };
  QG.actions['sync-choice'] = () => QG.sync.resumeChoice();
  QG.actions['fam-create'] = () => ui.confirm({ title: 'Créer l’espace famille ?', message: 'La maison, la famille, la cuisine, le budget familial et l’agenda familial deviennent partageables. Freya, ton bien-être et tes notes restent privés. Une copie de sécurité est faite avant.', confirmLabel: 'Créer',
    onConfirm: () => { QG.sync.createFoyer().then((id) => { ui.toast('Espace famille créé : ' + id, 'success'); QG.render(); }).catch((err) => ui.toast(QG.sync.message(err), 'error')); } });
  QG.actions['fam-join'] = (el) => { const c = (el.closest('.fam-join').querySelector('.fam-code') || {}).value || '';
    ui.confirm({ title: 'Rejoindre cet espace famille ?', message: 'Cet appareil repart d’un Mon QG vide avec l’espace commun. Une copie de sécurité est faite avant.', confirmLabel: 'Rejoindre',
      onConfirm: () => { QG.sync.join(c).catch((err) => ui.toast(QG.sync.message(err), 'error')); } }); };
  QG.actions['fam-revoke'] = (el) => QG.sync.revoke(el.dataset.email).catch((err) => ui.toast(QG.sync.message(err), 'error'));
  QG.actions['fam-remove'] = (el) => ui.confirm({ title: 'Retirer cette personne de l’espace famille ?', message: 'Elle n’aura plus accès à l’espace commun. Ses données personnelles ne sont pas touchées.', confirmLabel: 'Retirer',
    onConfirm: () => { QG.sync.removeMember(el.dataset.uid).catch((err) => ui.toast(QG.sync.message(err), 'error')); } });
  QG.actions['sync-out'] = () => ui.confirm({ title: 'Se déconnecter de cet appareil ?', message: 'Tes données restent sur cet appareil et sur ton compte. Elles ne se synchroniseront plus ici jusqu’à ta prochaine connexion.', confirmLabel: 'Me déconnecter',
    onConfirm: () => QG.sync.signOut().then(() => QG.render()) });
  QG.actions['sync-reset'] = () => {
    const e = (document.querySelector('#sync-form [name=email]') || {}).value || '';
    if (!e) { ui.toast('Écris d’abord ton adresse e-mail.', 'error'); return; }
    QG.sync.reset(e).then(() => ui.toast('E-mail envoyé : regarde ta boîte (et les indésirables).', 'success')).catch((err) => ui.toast(QG.sync.message(err), 'error'));
  };
  QG.actions['salon-unlink'] = () => ui.confirm({ title: 'Retirer le lien de l’agenda ?', message: 'Le lien et les rendez-vous lus sont effacés de ce navigateur. Ton agenda en ligne n’est pas touché.', confirmLabel: 'Retirer', danger: true,
    onConfirm: () => { QG.salonFeed.setUrl(''); QG.salonFeed.clearCache(); QG.salonFeed.status = { state: 'none', message: '' }; QG.render(); } });
  QG.actions['salon-import'] = (el) => {
    const f = el.files && el.files[0]; if (!f) return;
    f.text().then((t) => { const n = QG.salonFeed.importText(t); QG.render(); ui.toast(`${n} rendez-vous et blocages importés.`, 'success'); })
      .catch((e) => ui.toast(e.message || 'Fichier illisible.', 'error'));
  };

  QG.actions['set-svccolor'] = (el) => { S.state.settings.serviceColors = Object.assign({}, S.state.settings.serviceColors, { [el.dataset.kind]: el.value }); S.commit(); };
  QG.actions['set-titlefont'] = (el) => { S.state.settings.titleFont = el.value; S.commit(); };

  QG.views.reglages = {
    render(p) {
      const st = S.state; const set = st.settings;
      const who = p.dispo || set.currentPerson;
      const av = set.availability[who] || {};
      const pl = set.planner;
      const snaps = S.snapshots();
      const sizeKb = Math.round(((localStorage.getItem(S.KEY) || '').length * 2) / 1024);
      const demo = S.demoCount();

      const appearance = `
        <div class="seg-choice" role="radiogroup" aria-label="Thème">
          <label class="radio-card"><input type="radio" name="theme" value="clair" ${set.theme !== 'sombre' ? 'checked' : ''} data-change="set-theme"><span>${ui.icon('sun')}Clair (recommandé)</span></label>
          <label class="radio-card"><input type="radio" name="theme" value="sombre" ${set.theme === 'sombre' ? 'checked' : ''} data-change="set-theme"><span>${ui.icon('moon')}Sombre</span></label>
        </div>
        <p class="field-label" style="margin-top:1rem">Police des titres</p>
        <div class="seg-choice font-pick" role="radiogroup" aria-label="Police des titres">
          ${[['playfair', 'Playfair Display', 'Playfair Display', 'Chic et très lisible'], ['bodoni', 'Bodoni Moda', 'Bodoni Moda', 'La plus « mode »'], ['dmserif', 'DM Serif Display', 'DM Serif Display', 'La plus contrastée'], ['cormorant', 'Cormorant', 'Cormorant Garamond', 'La plus fine']].map(([v, l, fam, d]) => `<label class="radio-card"><input type="radio" name="titlefont" value="${v}" ${(set.titleFont || 'playfair') === v ? 'checked' : ''} data-change="set-titlefont"><span><b class="fp-s" style="font-family:'${fam}',serif">Mes tâches</b><small>${l} · ${d}</small></span></label>`).join('')}
        </div>
        <p class="field-hint">Le texte courant reste en Jost, pour la lisibilité. Change autant que tu veux : rien d’autre n’est modifié.</p>
        <p class="field-label" style="margin-top:1rem">Animations</p>
        <div class="seg-choice" role="radiogroup" aria-label="Animations">
          ${[['auto', 'Comme mon ordinateur'], ['on', 'Toujours'], ['off', 'Aucune']].map(([v, l]) => `<label class="radio-card"><input type="radio" name="motion" value="${v}" ${(set.motion || 'auto') === v ? 'checked' : ''} data-change="set-motion"><span>${l}</span></label>`).join('')}
        </div>
        <p class="field-hint">Si rien ne bouge quand tu coches une tâche, ton ordinateur demande sans doute de « réduire les animations » : choisis « Toujours ».</p>`;

      const people = `
        <div class="form-grid">${set.people.map((pp) => ui.field(pp.id === 'moi' ? 'Personne principale' : pp.kid ? 'Enfant' : 'Conjoint', `<input type="text" value="${U.esc(pp.name)}" data-change="set-person-name" data-id="${pp.id}">`)).join('')}</div>
        <p class="field-hint">La couleur de chacun dans l’agenda, la même pour toute la famille :</p>
        ${set.people.map((pp) => `<div class="svc-color-row"><span>${U.esc(pp.name)}</span><span class="ev-swatches">${ui.EV_COLORS.map(([c, cn]) => `<label class="ev-sw" title="${cn}"><input type="radio" name="pcol-${pp.id}" value="${c}" data-change="set-person-color" data-id="${pp.id}" ${ui.personColor(pp.id) === c ? 'checked' : ''}><span style="background:${c}" aria-label="${cn}"></span></label>`).join('')}</span></div>`).join('')}
        ${set.people.filter((pp) => !S.MAIN_PEOPLE.includes(pp.id)).map((pp) => `<div class="btn-row person-extra"><span>« ${U.esc(pp.name)} » est en trop ? Rattacher ses tâches à</span>${ui.select('to', set.people.filter((x) => S.MAIN_PEOPLE.includes(x.id) && !!x.kid === !!pp.kid).map((x) => ({ value: x.id, label: x.name })), '')}<button type="button" class="btn btn-soft btn-sm" data-action="person-merge" data-id="${U.esc(pp.id)}">Retirer la fiche</button></div>`).join('')}
        <p class="hint-box">${ui.icon('lock')}<span>Le sélecteur « Je suis » change seulement l’affichage. Dans cette version locale, <strong>il ne protège rien</strong> : toute personne qui utilise ce navigateur voit tout. Les vrais comptes séparés, avec des droits contrôlés par un serveur, sont prévus en phase 4.</span></p>`;

      const domains = `
        <ul class="domain-list">${ui.domains().map((d) => {
          const used = st.tasks.filter((t) => t.domainId === d.id).length + st.events.filter((e) => e.domainId === d.id).length + st.projects.filter((x) => x.domainId === d.id).length;
          return `<li>
            <input type="color" value="${U.esc(d.color)}" data-change="set-domain-color" data-id="${d.id}" aria-label="Couleur de ${U.esc(d.name)}">
            <input type="text" value="${U.esc(d.name)}" data-change="set-domain-name" data-id="${d.id}" aria-label="Nom du domaine">
            <label class="check small" title="Les rendez-vous de ce domaine proposent tarif et règlement, et comptent dans le chiffre d’affaires"><input type="checkbox" ${d.pro ? 'checked' : ''} data-change="set-domain-pro" data-id="${d.id}"><span>Pro</span></label>
            <span class="muted small">${used} élément${used > 1 ? 's' : ''}</span>
            <button type="button" class="icon-btn" data-action="domain-delete" data-id="${d.id}" aria-label="Supprimer le domaine ${U.esc(d.name)}">${ui.icon('trash')}</button>
          </li>`; }).join('')}</ul>
        <form class="inline-add" id="domain-add"><input type="text" name="name" placeholder="Nouveau domaine…" aria-label="Nom du nouveau domaine"><button class="btn btn-soft" type="submit">Ajouter</button></form>`;

      const availability = `
        <div class="toolbar">${ui.select('dispo', ui.personOptions(), who, 'id="dispo-who" aria-label="Disponibilités de"')}</div>
        <table class="avail-table">
          <thead><tr><th scope="col">Jour</th><th scope="col">Disponible</th><th scope="col">De</th><th scope="col">À</th></tr></thead>
          <tbody>${U.WEEK_ORDER.map((d) => { const a = av[d] || { active: false, start: '09:00', end: '18:00' }; return `<tr>
            <th scope="row">${U.cap(U.WEEKDAYS[d])}</th>
            <td><input type="checkbox" ${a.active ? 'checked' : ''} data-change="set-avail" data-who="${who}" data-day="${d}" data-k="active" aria-label="${U.WEEKDAYS[d]} disponible"></td>
            <td>${ui.timeSelect('', a.start, `data-change="set-avail" data-who="${who}" data-day="${d}" data-k="start" aria-label="Début ${U.WEEKDAYS[d]}"`)}</td>
            <td>${ui.timeSelect('', a.end, `data-change="set-avail" data-who="${who}" data-day="${d}" data-k="end" aria-label="Fin ${U.WEEKDAYS[d]}"`)}</td></tr>`; }).join('')}</tbody>
        </table>
        <div class="form-grid" style="margin-top:1rem">
          <label class="check"><input type="checkbox" ${set.lunch.active ? 'checked' : ''} data-change="set-lunch" data-k="active"><span>Pause déjeuner protégée</span></label>
          <span></span>
          ${ui.field('Début du déjeuner', ui.timeSelect('', set.lunch.start, 'data-change="set-lunch" data-k="start"'))}
          ${ui.field('Durée (minutes)', `<input type="number" min="0" max="180" step="5" value="${set.lunch.duration}" data-change="set-lunch" data-k="duration">`)}
        </div>
        <p class="field-hint">Ce sont les plages où le programme peut placer des tâches. Les jours non cochés restent libres (pratique pour préserver tes week-ends). Rendez-vous et soirées (équitation…) se gèrent dans l’agenda.</p>`;

      const num = (k, label, min, max, step, hint) => ui.field(label, `<input type="number" min="${min}" max="${max}" step="${step}" value="${pl[k]}" data-change="set-planner" data-k="${k}">`, hint);
      const planner = `
        <div class="form-grid">
          <label class="field span-2"><span class="field-label">Remplissage maximum du temps libre : <output id="fill-out">${pl.fillRatio}</output> %</span>
            <input type="range" min="30" max="100" step="5" value="${pl.fillRatio}" data-change="set-planner" data-k="fillRatio" id="fill-range">
            <span class="field-hint">À 70 %, il reste 30 % de marge pour les imprévus, les transitions et la vraie vie.</span></label>
          ${num('maxTasks', 'Nombre maximum de tâches par jour', 1, 20, 1)}
          ${num('bufferMin', 'Marge avant/après un rendez-vous (min)', 0, 60, 5)}
          ${num('breakEvery', 'Pause après (min de travail continu)', 30, 240, 15)}
          ${num('breakMin', 'Durée de la pause (min)', 5, 60, 5)}
          ${num('sizeRapide', 'Une tâche « rapide » compte pour (min)', 5, 60, 5)}
          ${num('sizeMoyenne', 'Une tâche « moyenne » compte pour (min)', 15, 180, 5)}
          ${num('sizeGrosse', 'Une « grosse » tâche compte pour (min)', 30, 480, 15)}
          ${num('defaultDuration', 'Une tâche sans taille compte pour (min)', 5, 120, 5)}
          ${num('minSlot', 'Créneau minimum utilisable (min)', 5, 60, 5)}
        </div>`;

      const backup = `
        <p>${ui.icon('info', 'ic-inline')} Dernière sauvegarde exportée : <strong>${st.meta.lastExportAt ? U.fmtDateTime(st.meta.lastExportAt) : 'jamais'}</strong>. Dernier enregistrement : ${U.fmtDateTime(st.meta.lastSavedAt)}.</p>
        <div class="btn-row">
          <button type="button" class="btn btn-primary" data-action="export">${ui.icon('download')}Exporter une sauvegarde</button>
          <label class="btn btn-soft file-btn">${ui.icon('upload')}Restaurer ou importer un fichier…<input type="file" accept=".json,application/json" id="import-file" hidden></label>
        </div>
        <p class="field-hint">L’export crée un fichier <code>.json</code> contenant toutes tes données. Range-le par exemple dans iCloud Drive ou Google Drive. L’import montre toujours un aperçu et ne modifie rien sans ta confirmation.</p>
        <h3 class="sub-title">Copies de sécurité automatiques</h3>
        <p class="muted small">Créées avant chaque opération risquée (restauration, import, suppression des exemples…). Les ${snaps.length ? snaps.length : ''} plus récentes sont gardées dans ce navigateur.</p>
        ${snaps.length ? `<ul class="mini-list">${snaps.map((s, i) => `<li><span class="mini-time">${U.fmtDateTime(s.at)}</span><span>${U.esc(s.label)}</span><button type="button" class="btn btn-ghost btn-sm" data-action="snapshot-restore" data-i="${i}">Revenir à cette copie</button></li>`).join('')}</ul>` : '<p class="muted">Aucune copie pour l’instant.</p>'}
        ${S.loadError ? `<button type="button" class="btn btn-soft" data-action="download-raw">${ui.icon('download')}Télécharger la copie brute des données illisibles</button>` : ''}`;

      const demoSec = `
        <p>${demo ? `<strong>${demo}</strong> élément${demo > 1 ? 's' : ''} fictif${demo > 1 ? 's' : ''} (étiquette <span class="chip chip-demo">Exemple</span>).` : 'Aucune donnée fictive : tout ce que tu vois est réel.'}</p>
        <div class="btn-row">
          ${demo ? `<button type="button" class="btn btn-primary" data-action="demo-remove">${ui.icon('trash')}Supprimer toutes les données fictives</button>` : `<button type="button" class="btn btn-soft" data-action="demo-add">Recharger les exemples</button>`}
        </div>
        <p class="field-hint">Tes vraies données (tout ce que tu as créé ou modifié) ne sont jamais touchées par ce bouton. Modifier un exemple le transforme en donnée réelle.</p>`;

      const danger = `
        <p class="muted">Efface toutes les données de ce navigateur (une copie de sécurité est faite juste avant).</p>
        <button type="button" class="btn btn-danger-ghost" data-action="reset-all">${ui.icon('trash')}Tout effacer</button>`;

      const about = `
        <dl class="about">
          <dt>Version</dt><dd>${QG.VERSION}</dd>
          <dt>Stockage</dt><dd>Dans ce navigateur uniquement (${sizeKb} Ko utilisés). Rien n’est envoyé sur Internet.</dd>
          <dt>Fuseau</dt><dd>Europe/Paris — ${U.fmtDateTime(new Date().toISOString())}</dd>
          <dt>Documentation</dt><dd><a href="docs/guide.html" target="_blank" rel="noopener">Guide d’utilisation</a> · <a href="docs/format-import.html" target="_blank" rel="noopener">Échanger avec ChatGPT / Claude</a></dd>
        </dl>`;

      const F = QG.salonFeed; const fu = F.url(); const fc = F.cache();
      const salonSec = `
        <p class="vs-set">${ui.icon('school')}Vacances scolaires dans l’agenda : <b>${QG.schoolHol && QG.schoolHol.zone() ? 'zone ' + QG.schoolHol.zone() : 'non affichées'}</b> <button type="button" class="btn btn-soft btn-sm" data-action="school-zone">Changer</button></p>
        <p class="hint-box">${ui.icon('lock')}<span>Ce lien est <strong>privé</strong> : il donne accès à ton agenda. Il reste uniquement dans ce navigateur. Il n’est pas dans le code de l’application, ni dans les sauvegardes exportées. Les numéros de téléphone des clientes ne sont pas conservés.</span></p>
        ${fu ? `<p class="sal-linked">${ui.icon('check')}Lien enregistré <code>${U.esc(fu.replace(/(key=)[^&]+/i, '$1••••••'))}</code></p>
          <div class="btn-row"><button type="button" class="btn btn-primary" data-action="salon-refresh">${ui.icon('repeat')}Recharger maintenant</button>
          <button type="button" class="btn btn-ghost" data-action="salon-unlink">Retirer le lien</button></div>`
        : `<form class="form-grid" id="salon-form"><label class="field span-2"><span class="field-label">Lien iCal privé de l’agenda du salon</span><input type="url" name="url" required placeholder="https://…" autocomplete="off" spellcheck="false"></label>
          <div class="btn-row span-2"><button class="btn btn-primary" type="submit">Enregistrer et lire</button></div></form>`}
        <p class="field-hint">${fc ? `Dernière lecture : ${U.esc(U.fmtDateTime(fc.at))} (${fc.source === 'fichier' ? 'fichier importé' : 'lien'}) · ${fc.events.length} rendez-vous et blocages.` : 'Rien n’a encore été lu.'}
          ${F.status.state === 'blocked' || F.status.state === 'error' ? `<br><strong>Dernier essai :</strong> ${U.esc(F.status.message)}` : ''}</p>
        <div class="svc-colors"><span class="field-label">Couleur des prestations dans l’agenda</span>
          ${[['remplissage', 'Remplissage'], ['pose', 'Pose complète']].map(([k, n]) => `<label class="svc-color-row"><span>${n}</span><span class="ev-swatches">${ui.EV_COLORS.map(([c, cn]) => `<label class="ev-sw" title="${cn}"><input type="radio" name="svc-${k}" value="${c}" data-change="set-svccolor" data-kind="${k}" ${((S.state.settings.serviceColors || {})[k] || '') === c ? 'checked' : ''}><span style="background:${c}"></span></label>`).join('')}</span></label>`).join('')}</div>
        <details class="sal-help"><summary>Le lien n’est pas lu ? Les solutions</summary>
          <p>Mon QG s’ouvre comme un fichier sur ton ordinateur. Par sécurité, le navigateur ne laisse un fichier lire un autre site que si ce site l’autorise. Aujourd’hui, le serveur de ton agenda ne l’autorise pas.</p>
          <p><strong>Solution durable :</strong> la personne qui gère ton site de prise de rendez-vous ajoute, uniquement pour l’adresse du flux iCal, l’en-tête suivant :</p>
          <pre>Access-Control-Allow-Origin: *</pre>
          <p>En PHP, c’est une ligne au début de la réponse du flux : <code>header('Access-Control-Allow-Origin: *');</code>. Le lien reste protégé par sa clé.</p>
          <p><strong>En attendant :</strong> ouvre ton lien dans le navigateur, enregistre le fichier <code>.ics</code>, puis importe-le ici. Les rendez-vous restent affichés jusqu’au prochain import.</p>
          <label class="btn btn-ghost">${ui.icon('upload')}Importer un fichier .ics<input type="file" accept=".ics,text/calendar" hidden data-change="salon-import"></label>
        </details>`;

      const Y = QG.sync; const ys = Y ? Y.status : { state: 'off' };
      const ylab = { off: 'Non connectée', connecting: 'Connexion…', ok: 'Synchronisé', saving: 'Envoi en cours…', offline: 'Hors ligne : envoi au retour de la connexion', error: 'Problème', paused: 'En attente de ton choix' }[ys.state] || ys.state;
      const syncSec = !Y || !Y.available() ? '<p class="muted">Synchronisation indisponible dans ce navigateur.</p>' : ys.user ? `
        <p class="sync-state is-${ys.state}"><span class="sync-dot"></span><strong>${U.esc(ylab)}</strong>${ys.lastAt ? ` <span class="muted small">· dernier échange à ${U.esc(new Date(ys.lastAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }))}</span>` : ''}</p>
        <p>Connectée avec <strong>${U.esc(ys.user.email)}</strong>. Tout ce que tu notes ici part sur ton compte, et ce que tu notes sur un autre appareil arrive ici.</p>
        ${ys.message ? `<p class="hint-box hint-warn">${ui.icon('alert')}<span>${U.esc(ys.message)}</span></p>` : ''}
        <div class="btn-row">${ys.state === 'paused' ? `<button type="button" class="btn btn-primary" data-action="sync-choice">Choisir quelles données garder</button>` : ''}
          <button type="button" class="btn btn-soft" data-action="sync-now">${ui.icon('refresh')}Envoyer maintenant</button>
          <button type="button" class="btn btn-ghost" data-action="sync-out">Me déconnecter de cet appareil</button></div>
        <p class="field-hint">Restent sur chaque appareil : les photos (bandeau, vision board)${QG.isMember() ? '' : ' et le lien privé de l’agenda du salon'}.</p>`
        : `<form id="sync-form" class="form-grid" autocomplete="on">
          <label class="field"><span class="field-label">Adresse e-mail</span><input type="email" name="email" autocomplete="username" required></label>
          <label class="field"><span class="field-label">Mot de passe</span><input type="password" name="pw" autocomplete="current-password" minlength="6" required></label>
          <label class="field span-2"><span class="field-label">Code d’espace famille <span class="muted">(seulement si on t’a invité·e)</span></span><input type="text" name="code" placeholder="QG-XXXXXX" autocapitalize="characters" autocomplete="off"></label>
          <div class="btn-row span-2"><button type="submit" class="btn btn-primary" data-mode="in">Me connecter</button>
            <button type="submit" class="btn btn-soft" data-mode="up">Créer mon compte</button>
            <button type="button" class="btn-link" data-action="sync-reset">Mot de passe oublié</button></div>
          ${ys.message ? `<p class="hint-box hint-warn span-2">${ui.icon('alert')}<span>${U.esc(ys.message)}</span></p>` : ''}
        </form>
        <p class="field-hint">Une seule fois par appareil. Tes données restent aussi sur l’appareil : Mon QG marche même sans Internet.</p>`;
      const famPeople = S.state.settings.people || [];
      let famSec = '';
      if (Y && Y.available() && ys.user) {
        if (!Y.inFoyer()) famSec = `
          <p>Partage avec ta famille la maison et les travaux, la famille, la cuisine (recettes, menus, courses), les listes d’envies communes et l’agenda familial. Une tâche ou un rendez-vous qui concerne une autre personne que toi est aussi partagé.</p>
          <p class="hint-box">${ui.icon('lock')}<span><strong>Restent privés, même pour la famille :</strong> Freya (salon, formation, réseaux, encaissements), finances, bien-être (poids, cycle, humeurs), objectifs perso, listes d’envies à cadenas, vision board et notes du planner. Le serveur refuse l’accès à ton espace personnel à tout autre compte.</span></p>
          <div class="btn-row"><button type="button" class="btn btn-primary" data-action="fam-create">${ui.icon('plus')}Créer l’espace famille</button></div>
          <details class="fam-join"><summary>On m’a invité·e : rejoindre un espace famille</summary>
            <p class="field-hint">Tu repars d’un Mon QG vide avec l’espace commun (une copie de sécurité de cet appareil est faite avant).</p>
            <div class="btn-row"><input type="text" class="fam-code" placeholder="QG-XXXXXX" autocapitalize="characters"><button type="button" class="btn btn-soft" data-action="fam-join">Rejoindre</button></div></details>`;
        else {
          const f = Y.foyer || {}; const owner = Y.isOwner();
          const members = Object.keys(f.members || {}).map((u) => `<li><strong>${U.esc(Y.personName((f.roles || {})[u]))}</strong> <span class="muted small">${U.esc((f.emails || {})[u] || '')}</span>${owner && u !== f.owner ? ` <button type="button" class="btn-link" data-action="fam-remove" data-uid="${U.esc(u)}">retirer</button>` : ''}</li>`).join('');
          const invites = (f.invites || []).filter((e) => !Object.values(f.emails || {}).includes(e)).map((e) => `<li>${U.esc(e)} <span class="muted small">invité·e comme ${U.esc(Y.personName((f.inviteRoles || {})[e.replace(/\./g, ',')]))}, pas encore arrivé·e</span>${owner ? ` <button type="button" class="btn-link" data-action="fam-revoke" data-email="${U.esc(e)}">annuler</button>` : ''}</li>`).join('');
          const taken = Object.values(f.roles || {});
          const opts = famPeople.filter((p) => !taken.includes(p.id) && !p.kid).map((p) => `<option value="${U.esc(p.id)}">${U.esc(p.name)}</option>`).join('');
          famSec = `
          <p>Code de l’espace : <strong class="fam-code-show">${U.esc(Y.code())}</strong>. Tu y es en tant que <strong>${U.esc(Y.personName(Y.myRole()))}</strong>.</p>
          <ul class="fam-list">${members}${invites}</ul>
          ${owner ? (opts ? `<form id="fam-invite" class="form-grid">
            <label class="field"><span class="field-label">Adresse e-mail à inviter</span><input type="email" name="email" required></label>
            <label class="field"><span class="field-label">C’est</span><select name="role">${opts}</select></label>
            <div class="btn-row span-2"><button type="submit" class="btn btn-primary">Inviter</button></div></form>
            <p class="field-hint">Ensuite, sur son téléphone : ouvrir Mon QG › Réglages › Mes appareils › son e-mail, un mot de passe, le code <strong>${U.esc(Y.code())}</strong> › « Créer mon compte ». Il faut les deux : le code seul ne suffit pas.</p>` : '<p class="muted small">Tous les adultes sont dans l’espace. La vue des enfants viendra plus tard.</p>') : ''}
          <label class="check"><input type="checkbox" data-change="share-hours" ${S.state.settings.shareHours === false ? '' : 'checked'}><span>Montrer mes horaires de travail à ma famille (« travaille de 9 h à 18 h »)</span></label>
          <p class="field-hint">Seulement l’heure du premier et du dernier rendez-vous de chaque jour : ni cliente, ni prestation, ni nombre de rendez-vous.</p>
          <p class="field-hint">Partagé : maison, famille, cuisine, nos envies, agenda familial et tout ce qui concerne une autre personne que toi. Privé : Freya, finances, bien-être, objectifs perso, listes d’envies à cadenas, vision, notes.</p>`;
        }
      }
      return `
        ${ui.pageHead({ eyebrow: 'configuration', title: 'Réglages' })}
        <nav class="settings-nav" aria-label="Sections des réglages">
          ${[['s-sync', 'Mes appareils'], ['s-famille', 'Espace famille'], ['agenda-salon', 'Agenda du salon'], ['s-backup', 'Sauvegarde'], ['s-demo', 'Données fictives'], ['s-dispo', 'Disponibilités'], ['s-planner', 'Planification'], ['s-domains', 'Domaines'], ['s-people', 'Personnes'], ['s-look', 'Apparence']].filter(([id]) => id !== 'agenda-salon' || !QG.isMember()).map(([id, l]) => `<a href="#/reglages" data-scroll="${id}" class="chip">${l}</a>`).join('')}
        </nav>
        <div class="settings-grid">
          ${section('s-sync', 'Mes appareils (synchronisation)', 'refresh', syncSec, 'Retrouve les mêmes données sur ton Mac et ton téléphone.')}
          ${famSec ? section('s-famille', 'Espace famille', 'users', famSec) : ''}
          ${QG.isMember() ? '' : section('agenda-salon', 'Agenda du salon', 'calendar', salonSec, 'Tes rendez-vous de prise en ligne, relus à chaque ouverture de Mon QG et affichés sur l’accueil.')}
          ${section('s-backup', 'Sauvegarde et restauration', 'download', backup)}
          ${section('s-demo', 'Données fictives', 'sparkle', demoSec)}
          ${section('s-dispo', 'Disponibilités', 'clock', availability)}
          ${section('s-planner', 'Planification automatique', 'refresh', planner, 'Le programme se calcule avec des règles simples et explicables. Il ne déplace jamais un rendez-vous fixe.')}
          ${section('s-domains', 'Domaines', 'list', domains, 'Les catégories de tes tâches, rendez-vous et objectifs.')}
          ${section('s-people', 'Personnes', 'users', people)}
          ${section('s-look', 'Apparence', 'sun', appearance)}
          ${section('s-about', 'À propos', 'info', about)}
          ${section('s-danger', 'Zone sensible', 'alert', danger)}
        </div>`;
    },
    mount(root, p) {
      if (p.bloc) { const t = document.getElementById(p.bloc); if (t) setTimeout(() => t.scrollIntoView({ block: 'start' }), 30); }
      const yf = root.querySelector('#sync-form');
      if (yf) yf.addEventListener('submit', (ev) => {
        ev.preventDefault(); const mode = (ev.submitter && ev.submitter.dataset.mode) || 'in'; const d = ui.formData(yf);
        const code = (d.code || '').trim(); const go = mode === 'up' ? QG.sync.signUp(d.email, d.pw, code) : QG.sync.signIn(d.email, d.pw, code);
        yf.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        go.then(() => ui.toast(mode === 'up' ? 'Compte créé : tu es connectée' : 'Connectée', 'success'))
          .catch((err) => { QG.sync.status.message = QG.sync.message(err); QG.render(); });
      });
      const fi = root.querySelector('#fam-invite');
      if (fi) fi.addEventListener('submit', (ev) => { ev.preventDefault(); const d = ui.formData(fi);
        QG.sync.invite(d.email, d.role).then(() => ui.toast('Invitation enregistrée', 'success')).catch((err) => ui.toast(QG.sync.message(err), 'error')); });
      const sf = root.querySelector('#salon-form');
      if (sf) sf.addEventListener('submit', async (e) => {
        e.preventDefault();
        const u = sf.url.value.trim();
        if (!QG.salonFeed.valid(u)) { ui.toast('Colle un lien complet qui commence par https://', 'error'); return; }
        QG.salonFeed.setUrl(u);
        const ok = await QG.salonFeed.refresh(); QG.render();
        ui.toast(ok ? 'Agenda du salon relié.' : 'Lien enregistré, mais pas encore lisible : voir les solutions.', ok ? 'success' : 'error');
      });
      root.querySelectorAll('[data-scroll]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); document.getElementById(a.dataset.scroll).scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
      const dw = root.querySelector('#dispo-who');
      dw.addEventListener('change', () => QG.go('reglages', { dispo: dw.value }));
      const fr = root.querySelector('#fill-range');
      fr.addEventListener('input', () => { root.querySelector('#fill-out').textContent = fr.value; });
      root.querySelector('#domain-add').addEventListener('submit', (e) => {
        e.preventDefault(); const n = e.target.name.value.trim(); if (!n) return;
        const palette = ['#89669E', '#C2A8D4', '#B07BAC', '#E8A98F', '#D9A5B3', '#8FA6C8', '#D8B27F'];
        S.state.settings.domains.push({ id: 'd_' + U.norm(n).replace(/ /g, '-').slice(0, 20) + '_' + Math.random().toString(36).slice(2, 5), name: n, color: palette[S.state.settings.domains.length % palette.length] });
        S.commit(); ui.toast('Domaine ajouté', 'success');
      });
      root.querySelector('#import-file').addEventListener('change', (e) => {
        const f = e.target.files[0]; if (!f) return;
        const r = new FileReader();
        r.onload = () => QG.importDialog(String(r.result), f.name);
        r.readAsText(f, 'utf-8');
        e.target.value = '';
      });
    }
  };

  // ---- Réglages enregistrés à chaque modification ----
  const saved = () => { S.commit({ silent: true }); ui.toast('Enregistré', 'success'); };
  QG.actions['set-theme'] = (el) => { S.state.settings.theme = el.value; S.commit(); };
  QG.actions['set-motion'] = (el) => { S.state.settings.motion = el.value; S.commit(); };
  QG.actions['person-merge'] = (el) => { const to = el.closest('.person-extra').querySelector('[name=to]').value; if (S.mergePerson(el.dataset.id, to)) ui.toast('Fiche retirée, tâches et rendez-vous rattachés', 'success'); };
  QG.actions['share-hours'] = (el) => { S.state.settings.shareHours = el.checked; S.commit(); QG.workHours.update(); ui.toast(el.checked ? 'Tes horaires sont visibles par ta famille' : 'Tes horaires ne sont plus partagés', 'success'); };
  QG.actions['set-person-color'] = (el) => { S.person(el.dataset.id).color = el.value; S.commit(); };
  QG.actions['set-person-name'] = (el) => { const v = el.value.trim(); if (!v) return; S.person(el.dataset.id).name = v; S.commit(); };
  QG.actions['set-domain-name'] = (el) => { const v = el.value.trim(); if (!v) return; S.domain(el.dataset.id).name = v; saved(); };
  QG.actions['set-domain-pro'] = (el) => { S.domain(el.dataset.id).pro = el.checked; saved(); };
  QG.actions['set-domain-color'] = (el) => { S.domain(el.dataset.id).color = el.value; saved(); };
  QG.actions['set-avail'] = (el) => {
    const av = S.state.settings.availability;
    av[el.dataset.who] = av[el.dataset.who] || {};
    const day = av[el.dataset.who][el.dataset.day] = av[el.dataset.who][el.dataset.day] || { active: false, start: '09:00', end: '18:00' };
    if (el.dataset.k === 'active') day.active = el.checked;
    else if (U.isHHMM(el.value)) day[el.dataset.k] = el.value;
    if (U.toMin(day.end) <= U.toMin(day.start)) ui.toast('Attention : l’heure de fin est avant l’heure de début.', 'error');
    saved();
  };
  QG.actions['set-lunch'] = (el) => {
    const l = S.state.settings.lunch;
    if (el.dataset.k === 'active') l.active = el.checked;
    else if (el.dataset.k === 'duration') l.duration = Math.max(0, +el.value || 0);
    else if (U.isHHMM(el.value)) l.start = el.value;
    saved();
  };
  QG.actions['set-planner'] = (el) => {
    const v = +el.value; if (isNaN(v)) return;
    const min = +el.min || 0, max = +el.max || 1000;
    S.state.settings.planner[el.dataset.k] = Math.min(max, Math.max(min, v));
    saved();
  };
  QG.actions['domain-delete'] = (el) => {
    const d = S.domain(el.dataset.id);
    ui.confirm({ title: 'Supprimer ce domaine ?', message: `Les éléments du domaine « ${U.esc(d.name)} » ne seront pas supprimés : ils deviendront « non classés ».`, confirmLabel: 'Supprimer le domaine', danger: true,
      onConfirm: () => {
        const st = S.state;
        st.settings.domains = st.settings.domains.filter((x) => x.id !== d.id);
        ['tasks', 'events', 'projects'].forEach((k) => st[k].forEach((x) => { if (x.domainId === d.id) x.domainId = null; }));
        S.commit();
      } });
  };

  // ---- Sauvegarde ----
  QG.actions.export = () => {
    const txt = S.exportJSON();
    const p = U.parisParts();
    ui.download(`mon-qg-sauvegarde-${p.year}-${p.month}-${p.day}-${p.hour}h${p.minute}.json`, txt);
    QG.render();
    ui.toast('Sauvegarde téléchargée. Range-la dans un dossier sûr (iCloud, Google Drive…).', 'success');
  };
  QG.actions['download-raw'] = () => { ui.download('mon-qg-donnees-brutes.txt', localStorage.getItem(S.KEY) || '', 'text/plain'); };
  QG.actions['snapshot-restore'] = (el) => {
    const s = S.snapshots()[+el.dataset.i];
    ui.confirm({ title: 'Revenir à cette copie ?', message: `Tes données actuelles seront remplacées par la copie du ${U.fmtDateTime(s.at)} (« ${U.esc(s.label)} »). Une copie de l’état actuel est faite avant.`, confirmLabel: 'Revenir à cette copie',
      onConfirm: () => { S.restoreSnapshot(+el.dataset.i); ui.toast('Copie restaurée', 'success'); } });
  };
  QG.actions['demo-remove'] = () => ui.confirm({ title: 'Supprimer les données fictives ?', message: `${S.demoCount()} éléments marqués « Exemple » seront supprimés. Tes vraies données restent intactes. Une copie de sécurité est faite avant.`, confirmLabel: 'Supprimer les exemples', danger: true,
    onConfirm: () => { S.removeDemo(); ui.toast('Données fictives supprimées. À toi de jouer !', 'success'); } });
  QG.actions['demo-add'] = () => { if (S.demoCount()) return; S.addDemo(); ui.toast('Exemples rechargés'); };
  QG.actions['reset-all'] = () => ui.confirm({ title: 'Tout effacer ?', message: 'Toutes les données de ce navigateur seront effacées. As-tu exporté une sauvegarde ? (Une copie de sécurité interne est faite juste avant.)', confirmLabel: 'Oui, tout effacer', danger: true,
    onConfirm: () => { S.resetAll(); ui.toast('Données effacées'); } });

  // ---- Fenêtre d'import (aperçu, erreurs, doublons, confirmation) ----
  QG.importDialog = (text, filename) => {
    const a = S.analyzeImport(text);
    const label = { tasks: 'Tâche', events: 'Rendez-vous', projects: 'Objectif', posts: 'Publication', recipes: 'Recette', menus: 'Repas' };
    const title = (v) => v ? (v.title || v.name || v.subject || (v.slot ? `${v.slot === 'diner' ? 'soir' : 'midi'} · ${v._recipeName || v.label || ''}` : '') || (v.recipeId || v.type ? 'repas déjà prévu' : '')) : '';
    if (a.errors.length && !a.items.length) {
      ui.modal({ title: 'Import impossible', body: `<ul class="plain-list">${a.errors.map((e) => `<li>${U.esc(e)}</li>`).join('')}</ul>`, actions: [{ label: 'Fermer', kind: 'primary' }] });
      return;
    }
    const counts = { nouveaux: a.items.filter((i) => i.include && !i.replaces).length, doublons: a.items.filter((i) => i.duplicateOf).length, erreurs: a.items.filter((i) => i.errors.length).length };
    const rows = a.items.map((it, idx) => {
      const status = it.errors.length ? `<span class="chip chip-late">Erreur</span>` : it.replaces ? `<span class="chip chip-soon">Remplace « ${U.esc(it.replaces.name || 'le repas prévu')} »</span>` : it.duplicateOf ? `<span class="chip chip-soon">Doublon possible</span>` : `<span class="chip chip-soft">Nouveau</span>`;
      const detail = it.errors.length ? `<span class="small is-late-text">${U.esc(it.errors.join(' ; '))}</span>` : it.duplicateOf ? `<span class="small muted">Ressemble à « ${U.esc(title(it.duplicateOf))} » déjà présent. Coche pour l’ajouter quand même.</span>` : '';
      const v = it.value || {};
      const meta = [v.dueDate ? 'échéance ' + U.fmtDMY(v.dueDate) : '', v.date ? U.fmtDMY(v.date) + (v.start ? ' ' + v.start : '') : (it.kind === 'posts' ? 'idée sans date' + (v.theme ? ' · ' + v.theme : '') : ''), v.durationMin ? U.fmtDuration(v.durationMin) : v.size ? 'taille ' + v.size : ''].filter(Boolean).join(' · ');
      return `<li class="import-row"><label class="check"><input type="checkbox" data-imp="${idx}" ${it.include ? 'checked' : ''} ${it.errors.length ? 'disabled' : ''}><span><strong>${label[it.kind]}</strong> — ${U.esc(title(it.value) || '(sans titre)')} ${meta ? `<span class="muted small">(${U.esc(meta)})</span>` : ''}</span></label>${status}${detail}</li>`;
    }).join('');
    const body = `
      <p class="lead-text">Fichier : <strong>${U.esc(filename || '')}</strong>${a.isFullBackup ? ' — sauvegarde complète de Mon QG' : ''}.</p>
      <div class="import-summary"><span class="chip chip-soft">${counts.nouveaux} à ajouter</span>${a.items.some((i) => i.replaces) ? `<span class="chip chip-soon">${a.items.filter((i) => i.replaces).length} repas remplacé(s)</span>` : ""}<span class="chip chip-soon">${counts.doublons} doublon(s) possible(s)</span><span class="chip ${counts.erreurs ? 'chip-late' : 'chip-soft'}">${counts.erreurs} erreur(s)</span></div>
      ${a.isFullBackup ? `<p class="hint-box">${ui.icon('info')}<span>Deux possibilités : <strong>ajouter</strong> uniquement les éléments cochés (rien n’est écrasé), ou <strong>remplacer</strong> toutes tes données par cette sauvegarde (utile sur un nouvel ordinateur ; une copie de sécurité est faite avant).</span></p>` : `<p class="hint-box">${ui.icon('info')}<span>Seuls les éléments cochés seront <strong>ajoutés</strong>. Aucune donnée existante n’est modifiée.</span></p>`}
      ${a.items.length > 1 ? `<label class="check import-all"><input type="checkbox" data-imp-all ${a.items.every((i) => i.include || i.errors.length) ? 'checked' : ''}><span><strong>Tout cocher / tout décocher</strong></span></label>` : ''}
      ${a.items.length ? `<ul class="import-list">${rows}</ul>` : ''}`;
    const actions = [{ label: 'Annuler' }];
    if (a.isFullBackup) actions.push({ label: 'Remplacer toutes mes données', kind: 'danger-ghost', run: () => {
      setTimeout(() => ui.confirm({ title: 'Remplacer toutes tes données ?', message: 'Tes données actuelles seront remplacées par celles du fichier. Une copie de sécurité de l’état actuel est créée juste avant (Réglages › Copies de sécurité).', confirmLabel: 'Remplacer', danger: true,
        onConfirm: () => { S.restoreFull(a.data); ui.toast('Sauvegarde restaurée', 'success'); } }), 10);
    } });
    actions.push({ label: 'Ajouter les éléments cochés', kind: 'primary', run: (m) => {
      m.querySelectorAll('[data-imp]').forEach((c) => { a.items[+c.dataset.imp].include = c.checked && !a.items[+c.dataset.imp].errors.length; });
      const n = a.items.filter((i) => i.include).length;
      if (!n) { ui.toast('Aucun élément coché.'); return false; }
      const added = S.applyImport(a);
      ui.toast(`${added} élément(s) ajouté(s).`, 'success');
    } });
    ui.modal({ title: 'Aperçu de l’import', body, actions, wide: true });
    const all = document.querySelector('[data-imp-all]');
    if (all) {
      const boxes = () => [...document.querySelectorAll('[data-imp]:not(:disabled)')];
      all.addEventListener('change', () => boxes().forEach((c) => { c.checked = all.checked; }));
      boxes().forEach((c) => c.addEventListener('change', () => { all.checked = boxes().every((x) => x.checked); }));
    }
  };
})(window.QG);
