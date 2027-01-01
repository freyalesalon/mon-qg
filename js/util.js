/* Mon QG — outils communs (dates, formats, petites fonctions).
   Toutes les dates sont stockées au format AAAA-MM-JJ et les heures en HH:MM (24 h).
   Le « jour actuel » et « l'heure actuelle » sont calculés dans le fuseau Europe/Paris. */
window.QG = window.QG || {};
(function (QG) {
  'use strict';
  const TZ = 'Europe/Paris';
  const U = {};

  U.uid = (prefix = 'id') =>
    prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  U.esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  U.clone = (o) => JSON.parse(JSON.stringify(o));

  // ---- Heure de Paris ----
  U.parisParts = (d = new Date()) => {
    const f = new Intl.DateTimeFormat('en-GB', {
      timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    });
    const o = {};
    f.formatToParts(d).forEach((p) => { o[p.type] = p.value; });
    return o;
  };
  // Permet aux tests de « figer » l'heure.
  U._fakeNow = null;
  U.now = () => (U._fakeNow ? new Date(U._fakeNow) : new Date());
  U.today = () => { const p = U.parisParts(U.now()); return `${p.year}-${p.month}-${p.day}`; };
  U.nowMin = () => { const p = U.parisParts(U.now()); return (+p.hour) * 60 + (+p.minute); };

  // ---- Dates « calendrier » (sans heure, donc sans souci de changement d'heure) ----
  U.parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  U.toISO = (dt) => dt.toISOString().slice(0, 10);
  U.addDays = (s, n) => { const d = U.parseISO(s); d.setUTCDate(d.getUTCDate() + n); return U.toISO(d); };
  U.addMonths = (s, n) => {
    const d = U.parseISO(s); const day = d.getUTCDate();
    d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n);
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    d.setUTCDate(Math.min(day, last));
    return U.toISO(d);
  };
  U.weekday = (s) => U.parseISO(s).getUTCDay(); // 0 = dimanche … 6 = samedi
  U.diffDays = (a, b) => Math.round((U.parseISO(b) - U.parseISO(a)) / 86400000); // b - a
  U.startOfWeek = (s) => U.addDays(s, -((U.weekday(s) + 6) % 7)); // lundi
  U.startOfMonth = (s) => s.slice(0, 8) + '01';
  U.daysInMonth = (s) => { const d = U.parseISO(s); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); };
  U.isISODate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && U.toISO(U.parseISO(s)) === s;
  U.isHHMM = (s) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

  const fmt = (s, opts) => new Intl.DateTimeFormat('fr-FR', Object.assign({ timeZone: 'UTC' }, opts)).format(U.parseISO(s));
  U.fmtLong = (s) => fmt(s, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  U.fmtDay = (s) => fmt(s, { weekday: 'long', day: 'numeric', month: 'long' });
  U.fmtShort = (s) => fmt(s, { weekday: 'short', day: 'numeric', month: 'short' });
  U.fmtDM = (s) => fmt(s, { day: 'numeric', month: 'short' });
  U.fmtDMY = (s) => fmt(s, { day: '2-digit', month: '2-digit', year: 'numeric' });
  U.fmtMonth = (s) => fmt(s, { month: 'long', year: 'numeric' });
  U.fmtWeekdayShort = (s) => fmt(s, { weekday: 'short' });
  U.cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  U.WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  U.WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

  U.fmtDateTime = (iso) => {
    if (!iso) return '—';
    return new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
  };

  // ---- Heures ----
  U.toMin = (hhmm) => { if (!hhmm) return null; const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
  U.toHHMM = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const EURO0 = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const EURO2 = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  U.fmtEuro = (n) => { n = +n || 0; return (Number.isInteger(n) ? EURO0 : EURO2).format(n).replace(/\u202f|\u00a0/g, ' '); };
  U.fmtDuration = (min) => {
    min = Math.round(min || 0);
    if (min < 60) return `${min} min`;
    const h = Math.floor(min / 60), r = min % 60;
    return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`;
  };
  U.roundUp = (m, step = 5) => Math.ceil(m / step) * step;

  // « aujourd'hui », « demain », « dans 3 jours », « en retard de 2 jours »
  U.relDay = (s, ref) => {
    const d = U.diffDays(ref || U.today(), s);
    if (d === 0) return "aujourd'hui";
    if (d === 1) return 'demain';
    if (d === -1) return 'hier';
    if (d > 1 && d < 7) return `dans ${d} jours`;
    if (d < -1) return `il y a ${-d} jours`;
    return U.fmtDM(s);
  };

  U.eur = (n) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n);
  U.norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  U.plural = (n, one, many) => `${n} ${n > 1 ? (many || one + 's') : one}`;

  QG.U = U;
})(window.QG);
