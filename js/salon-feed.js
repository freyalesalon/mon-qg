/* Mon QG — lecture du flux iCal privé de l'agenda du salon.
   Le lien privé est saisi par l'utilisatrice dans Réglages et gardé dans ce navigateur
   uniquement (clé localStorage séparée) : il n'est jamais écrit dans le code, ni dans
   les sauvegardes exportées. Les numéros de téléphone du flux ne sont pas conservés. */
(function (QG) {
  'use strict';
  const U = QG.U;
  const URL_KEY = 'monqg:salonFeed';
  const CACHE_KEY = 'monqg:salonCache';
  const F = {};

  F.status = { state: 'idle', message: '' };

  F.url = () => { try { return localStorage.getItem(URL_KEY) || ''; } catch (e) { return ''; } };
  F.setUrl = (u) => {
    u = (u || '').trim();
    if (u) localStorage.setItem(URL_KEY, u); else { localStorage.removeItem(URL_KEY); }
  };
  F.cache = () => { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch (e) { return null; } };
  F.clearCache = () => localStorage.removeItem(CACHE_KEY);
  F.valid = (u) => /^https:\/\/[^\s]+$/i.test((u || '').trim());

  // ---------- Lecture du format iCal ----------
  const unescape = (s) => s.replace(/\\n/gi, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\');

  // Convertit une date iCal en { date: 'AAAA-MM-JJ', min: minutes depuis minuit } à l'heure de Paris.
  F.toParis = (value, params) => {
    const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(value.trim());
    if (!m) return null;
    const date = `${m[1]}-${m[2]}-${m[3]}`;
    if (!m[4] || /VALUE=DATE(?!-)/i.test(params || '')) return { date, min: null };
    if (m[7]) { // heure universelle → heure de Paris
      const p = U.parisParts(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])));
      return { date: `${p.year}-${p.month}-${p.day}`, min: (+p.hour) * 60 + (+p.minute) };
    }
    // Heure locale (TZID=Europe/Paris ou heure « flottante ») : prise telle quelle.
    return { date, min: (+m[4]) * 60 + (+m[5]) };
  };

  F.parse = (text) => {
    if (!/BEGIN:VCALENDAR/i.test(text || '')) throw new Error('Ce n’est pas un agenda au format iCal.');
    const lines = text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n');
    const out = []; let ev = null;
    lines.forEach((line) => {
      if (/^BEGIN:VEVENT/i.test(line)) { ev = {}; return; }
      if (/^END:VEVENT/i.test(line)) { if (ev) out.push(ev); ev = null; return; }
      if (!ev) return;
      const i = line.indexOf(':'); if (i < 0) return;
      const head = line.slice(0, i); const val = line.slice(i + 1);
      const [name, ...params] = head.split(';');
      ev[name.toUpperCase()] = { val, params: params.join(';') };
    });
    return out.map((e) => {
      const s = e.DTSTART && F.toParis(e.DTSTART.val, e.DTSTART.params);
      if (!s) return null;
      let en = e.DTEND && F.toParis(e.DTEND.val, e.DTEND.params);
      if (!en) en = { date: s.date, min: s.min == null ? null : s.min + 60 };
      // Fin « toute la journée » : la date de fin iCal est exclue.
      if (s.min == null && en.min == null && en.date > s.date) en = { date: U.addDays(en.date, -1), min: null };
      const summary = unescape((e.SUMMARY || {}).val || '').trim();
      const cat = unescape((e.CATEGORIES || {}).val || '');
      const blocked = /bloqu/i.test(cat) || /bloqu|⛔/i.test(summary);
      let client = '', service = '';
      if (blocked) {
        service = summary.replace(/^⛔\s*/, '').replace(/^bloqu[ée]+\s*[–—-]\s*/i, '').trim();
      } else {
        // « Cliente – Prestation » : on coupe au premier tiret entouré d'espaces seulement.
        const cut = /\s[–—-]\s/.exec(summary);
        client = (cut ? summary.slice(0, cut.index) : summary).trim();
        service = cut ? summary.slice(cut.index + cut[0].length).trim() : '';
        if (!service) { // prestation : première ligne de la description, sans le téléphone
          service = unescape((e.DESCRIPTION || {}).val || '').split('\n')[0].trim();
        }
      }
      service = service.replace(/(?:tél\.?|tel\.?)?\s*\+?\d[\d .]{7,}\d/gi, '').trim();
      if (/^\+?\d[\d .]{7,}$/.test(client)) client = '';
      return {
        uid: (e.UID || {}).val || `${s.date}-${s.min}-${summary}`,
        start: s.date, startMin: s.min, end: en.date, endMin: en.min,
        client, service, blocked,
        cancelled: /CANCELLED/i.test((e.STATUS || {}).val || '')
      };
    }).filter((e) => e && !e.cancelled).sort((a, b) => (a.start + String(a.startMin ?? -1).padStart(5, '0')).localeCompare(b.start + String(b.startMin ?? -1).padStart(5, '0')));
  };

  const store = (events, source) => {
    const data = { at: new Date().toISOString(), source, events };
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch (e) { /* plein : on garde l'affichage en mémoire */ }
    return data;
  };

  // ---------- Rechargement (à chaque ouverture) ----------
  F.refresh = async () => {
    const url = F.url();
    if (!url) { F.status = { state: 'none', message: '' }; return false; }
    F.status = { state: 'loading', message: '' };
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => ctrl && ctrl.abort(), 15000);
    try {
      const r = await fetch(url, { cache: 'no-store', credentials: 'omit', signal: ctrl ? ctrl.signal : undefined });
      if (!r.ok) throw Object.assign(new Error(`Le serveur a répondu ${r.status}.`), { http: true });
      const events = F.parse(await r.text());
      store(events, 'lien');
      F.status = { state: 'ok', message: '' };
      return true;
    } catch (e) {
      F.status = e.http || /iCal/.test(e.message)
        ? { state: 'error', message: e.message }
        : { state: 'blocked', message: 'Le navigateur n’a pas pu lire le lien (pas d’Internet, ou le serveur de l’agenda ne l’autorise pas encore).' };
      return false;
    } finally { clearTimeout(timer); }
  };

  // Prestation courte : « Remplissage / pose sur ongles naturels — french / effets » → « Remplissage ».
  F.short = (service) => {
    const t = String(service || '').split(/\s[—–]\s/)[0].split(/\s\/\s/)[0].trim();
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
  };

  // Type de prestation pour la couleur de la pastille : pose complète ou remplissage (le reste : autre).
  F.kind = (service) => { const t = F.short(service).toLowerCase(); return /^pose/.test(t) ? 'pose' : /^remplissage/.test(t) ? 'remplissage' : 'autre'; };

  F.importText = (text) => { const events = F.parse(text); store(events, 'fichier'); F.status = { state: 'ok', message: '' }; return events.length; };

  // Rendez-vous et blocages qui touchent la période [from, to] (dates incluses).
  F.between = (from, to) => {
    const c = F.cache(); if (!c) return [];
    return c.events.filter((e) => e.start <= to && e.end >= from);
  };

  QG.salonFeed = F;
})(window.QG = window.QG || {});
