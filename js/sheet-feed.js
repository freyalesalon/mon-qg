/* Mon QG — lecture privée du budget familial depuis le Google Sheets (via le script docs/script-budget-google.gs).
   L'adresse et la clé restent dans ce navigateur (jamais dans les sauvegardes ni dans le code). */
(function (QG) {
  'use strict';
  const LINK = 'monqg:sheetLink', CACHE = 'monqg:sheetCache';
  const G = { status: { state: 'none', message: '' } };
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  G.link = () => read(LINK);
  G.cache = () => read(CACHE);
  G.setLink = (url, key) => {
    if (!url) { localStorage.removeItem(LINK); localStorage.removeItem(CACHE); G.status = { state: 'none', message: '' }; return; }
    localStorage.setItem(LINK, JSON.stringify({ url: url.trim(), key: (key || '').trim() }));
  };
  G.valid = (url) => /^https:\/\/script\.google(usercontent)?\.com\/.+/.test(String(url || '').trim());
  const num = (v) => (v == null || v === '' || !isFinite(+v) ? null : Math.round(+v * 100) / 100);
  G.normalize = (o) => ({
    available: num(o.available), savings: num(o.savings), groceriesBudget: num(o.groceriesBudget), groceriesSpent: num(o.groceriesSpent),
    bills: (o.factures || []).map((f, i) => ({ id: 'gs' + i, label: String(f.libelle || '').trim(), amount: num(f.montant) || 0, date: /^\d{4}-\d{2}-\d{2}$/.test(f.date || '') ? f.date : null })).filter((b) => b.label),
    readAt: new Date().toISOString()
  });
  G.refresh = async () => {
    const l = G.link(); if (!l || !l.url) { G.status = { state: 'none', message: '' }; return false; }
    G.status = { state: 'loading', message: '' };
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => ctrl && ctrl.abort(), 20000);
    try {
      const u = l.url + (l.url.includes('?') ? '&' : '?') + 'k=' + encodeURIComponent(l.key || '');
      const r = await fetch(u, { cache: 'no-store', credentials: 'omit', redirect: 'follow', signal: ctrl ? ctrl.signal : undefined });
      if (!r.ok) throw Object.assign(new Error(`Google a répondu ${r.status}.`), { known: true });
      let o; try { o = JSON.parse(await r.text()); } catch (e) { throw Object.assign(new Error('La réponse n’est pas celle du script Mon QG (as-tu choisi « Accès : tout le monde » ?).'), { known: true }); }
      if (o.erreur) throw Object.assign(new Error(o.erreur), { known: true });
      const data = G.normalize(o);
      try { localStorage.setItem(CACHE, JSON.stringify(data)); } catch (e) { /* plein */ }
      G.status = { state: 'ok', message: '' };
      return true;
    } catch (e) {
      G.status = { state: 'error', message: e.known ? e.message : 'Lecture impossible (pas d’Internet, ou adresse incorrecte).' };
      return false;
    } finally { clearTimeout(timer); }
  };
  QG.sheetFeed = G;
})(window.QG);
