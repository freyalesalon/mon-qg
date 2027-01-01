/* Mon QG — briques d'interface : icônes, fenêtres, messages, champs de formulaire. */
(function (QG) {
  'use strict';
  const U = QG.U;
  const ui = {};

  // Icônes fines (trait 1,35 px) : jeu Lucide (licence ISC, copié dans l'appli), plus le vernis et le cheval dessinés à la main.
  const P = {
    polish: '<path d="M10 3h4v5h-4z"/><path d="M9 8h6l1.5 3v8.5a1.5 1.5 0 0 1-1.5 1.5H9a1.5 1.5 0 0 1-1.5-1.5V11z"/><path d="M7.5 14h9"/>',
    cam: '<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
    cart: '<path d="m2.05 2.05 1.099-.028a1 1 0 0 1 1.008.815l2.69 14.347A1 1 0 0 0 7.83 18H18"/><path d="M4.563 5h16.435a1 1 0 0 1 .981 1.204l-1.026 6.226A2 2 0 0 1 18.962 14H6.25"/><circle cx="18" cy="20" r="2"/><circle cx="8" cy="20" r="2"/>',
    bath: '<path d="M10 4 8 6"/><path d="M17 19v2"/><path d="M2 12h20"/><path d="M7 19v2"/><path d="M9 5 7.621 3.621A2.121 2.121 0 0 0 4 5v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/>',
    plane: '<path d="M10.2 13.8 4 12l1.3-1.6 6.5.4 4.6-4.9a1.8 1.8 0 0 1 2.6 2.6l-4.9 4.6.4 6.5L13 21l-1.8-6.2"/><path d="m6 17 2-.5.5 2"/>',
    broom: '<path d="m16 22-1-4"/><path d="M19 14a1 1 0 0 0 1-1v-1a2 2 0 0 0-2-2h-3a1 1 0 0 1-1-1V4a2 2 0 0 0-4 0v5a1 1 0 0 1-1 1H6a2 2 0 0 0-2 2v1a1 1 0 0 0 1 1"/><path d="M19 14H5l-1.973 6.767A1 1 0 0 0 4 22h16a1 1 0 0 0 .973-1.233z"/><path d="m8 22 1-4"/>',
    dumbbell: '<path d="M17.596 12.768a2 2 0 1 0 2.829-2.829l-1.768-1.767a2 2 0 0 0 2.828-2.829l-2.828-2.828a2 2 0 0 0-2.829 2.828l-1.767-1.768a2 2 0 1 0-2.829 2.829z"/><path d="m2.5 21.5 1.4-1.4"/><path d="m20.1 3.9 1.4-1.4"/><path d="M5.343 21.485a2 2 0 1 0 2.829-2.828l1.767 1.768a2 2 0 1 0 2.829-2.829l-6.364-6.364a2 2 0 1 0-2.829 2.829l1.768 1.767a2 2 0 0 0-2.828 2.829z"/><path d="m9.6 14.4 4.8-4.8"/>',
    plate: '<path d="m16 2-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8a3 3 0 0 0 4.2 0L22 8"/><path d="M15 15 3.3 3.3a4.2 4.2 0 0 0 0 6l7.3 7.3c.7.7 2 .7 2.8 0zm0 0 7 7"/><path d="m2.1 21.8 6.4-6.3"/><path d="m19 5-7 7"/>',
    apple: '<path d="M12 6.528V3a1 1 0 0 1 1-1"/><path d="M18.237 21A15 15 0 0 0 22 11a6 6 0 0 0-10-4.472A6 6 0 0 0 2 11a15.1 15.1 0 0 0 3.763 10 3 3 0 0 0 3.648.648 5.5 5.5 0 0 1 5.178 0A3 3 0 0 0 18.237 21"/>',
    horse: '<path d="M18.5 21c-.4-3.6.6-6.6.4-9.4C18.6 7 15.6 4 12.4 3.6L13 1.8l-2.2 1.9-.9-.5L10 4.6C8 6 6 8.6 4.4 11.6c-.4.8-.2 1.7.6 2.1l.8.4c.7.3 1.4.2 1.9-.3l1.6-1.5c1 .1 1.9-.3 2.5-1"/><path d="M11.8 11.3c.3 3.6-1.3 6.6-1 9.7"/><path d="M13.2 4.2c2.2.9 3.4 2.6 3.7 5"/><circle cx="9.6" cy="7.6" r=".5" fill="currentColor"/>',
    photo: '<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/><circle cx="12" cy="13" r="3"/>',
    bin: '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    calendar: '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    list: '<path d="M13 5h8"/><path d="M13 12h8"/><path d="M13 19h8"/><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/>',
    sparkle: '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/>',
    school: '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
    home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>',
    pot: '<path d="M2 12h20"/><path d="M20 12v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8"/><path d="m4 8 16-4"/><path d="m8.86 6.78-.45-1.81a2 2 0 0 1 1.45-2.43l1.94-.48a2 2 0 0 1 2.43 1.46l.45 1.8"/>',
    wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    leaf: '<path d="M11 20a10 10 0 0 0 10-10 25.9 25.9 0 0 0-1.04-7.281 1 1 0 0 0-1.755-.325C15.833 5.5 13 5.5 9.8 6.1A7 7 0 0 0 11 20"/><path d="M2 21a5 5 0 0 1 2.911-4.544C7.613 15.212 8.351 15.24 11 13"/>',
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    settings: '<path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11"/>',
    star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    cols: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="M15 3v18"/>',
    flag: '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"/>',
    edit: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
    heart: '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>',
    sparkles: '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/>',
    book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/><path d="M8 7h8"/>',
    drop: '<path d="M12 3.5c3 3.6 5.5 6.9 5.5 10a5.5 5.5 0 0 1-11 0c0-3.1 2.5-6.4 5.5-10Z"/>',
    trash: '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    drum: '<path d="m2 2 8 8"/><path d="m22 2-8 8"/><ellipse cx="12" cy="9" rx="10" ry="5"/><path d="M7 13.4v7.9"/><path d="M12 14v8"/><path d="M17 13.4v7.9"/><path d="M2 9v8a10 5 0 0 0 20 0V9"/>',
    steps: '<path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z"/><path d="M16 17h4"/><path d="M4 13h4"/>',
    briefcase: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
    grip: '<circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>',
    arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    chevronLeft: '<path d="m15 18-6-6 6-6"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    bolt: '<path d="M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    download: '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
    upload: '<path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    menu: '<path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16"/>',
    close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    coffee: '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/><path d="M6 2v2"/>',
    repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    pin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
    more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    moon: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
    link: '<path d="m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13"/><path d="m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11"/><path d="m9 15 6-6"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    seedling: '<path d="M14 9.536V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3"/><path d="M4 9a5 5 0 0 1 8 4 5 5 0 0 1-8-4"/><path d="M5 21h14"/>',
    sunrise: '<path d="M12 3v6"/><path d="M16 17a4 4 0 0 0-8 0"/><path d="m19.07 9.93-1.41 1.41"/><path d="M2 17h2"/><path d="M20 17h2"/><path d="M22 21H2"/><path d="m4.93 9.93 1.41 1.41"/><path d="m9 6 3-3 3 3"/>',
    cake: '<path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8"/><path d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1"/><path d="M2 21h20"/><path d="M7 8v3"/><path d="M12 8v3"/><path d="M17 8v3"/><path d="M7 4h.01"/><path d="M12 4h.01"/><path d="M17 4h.01"/>',
    palette: '<path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/>',
    gift: '<path d="M12 7v14"/><path d="M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8"/><path d="M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5"/><rect x="3" y="7" width="18" height="4" rx="1"/>'
  };
  // Palette proposée pour colorer un rendez-vous (douce, lisible sur fond clair).
  ui.EV_COLORS = [['#8E3FE0', 'Violet'], ['#E6218C', 'Fuchsia'], ['#FF7A1A', 'Orange'], ['#FFC21F', 'Jaune soleil'], ['#2F6BFF', 'Bleu vif'], ['#22A9F2', 'Bleu ciel'], ['#E5263F', 'Rouge cerise'], ['#FF6F61', 'Corail'], ['#FF8CC6', 'Rose bonbon'], ['#B98CFF', 'Lilas'], ['#50365E', 'Aubergine']];
  // Anciennes teintes (jusqu'à la v3.28) déjà choisies → leur version franche.
  const VIVID = { '#89669E': '#8E3FE0', '#C9A0DC': '#B98CFF', '#E0806B': '#FF6F61', '#E3A04C': '#FF7A1A', '#B5487A': '#E6218C', '#6E9BC0': '#2F6BFF', '#C9849B': '#FF8CC6', '#9A8F84': '#22A9F2' };
  ui.vivid = (c) => (c && VIVID[String(c).toUpperCase()]) || c;
  // Une couleur par personne (modifiable dans Réglages › Personnes, commune à la famille).
  const PERSON_COLORS = { moi: '#8E3FE0', conjoint: '#2F6BFF', enfant1: '#E6218C', enfant2: '#FF7A1A' };
  ui.personColor = (id) => { const p = QG.store.person(id); return (p && /^#[0-9a-f]{6}$/i.test(p.color || '') && ui.vivid(p.color)) || PERSON_COLORS[id] || '#22A9F2'; };
  // Couleurs d'un rendez-vous : celle choisie, sinon celle de la prestation (agenda en ligne), sinon celles des personnes concernées.
  ui.evColors = (e) => {
    if (e.color) return [ui.vivid(e.color)];
    if (e.salon && !e.blocked && QG.salonFeed) { const sc = (S().settings.serviceColors || {})[QG.salonFeed.kind(e.service)]; if (sc) return [ui.vivid(sc)]; }
    const l = Array.from(new Set((e.who || []).map(ui.personColor))); return l.length ? l : ['#22A9F2'];
  };
  ui.evColor = (e) => ui.evColors(e)[0];
  const stripe = (l) => (l.length < 2 ? l[0] : `linear-gradient(to bottom, ${l.map((c, i) => `${c} ${Math.round(i * 100 / l.length)}% ${Math.round((i + 1) * 100 / l.length)}%`).join(', ')})`);
  ui.evStyle = (e, l = ui.evColors(e)) => `--ev:${l[0]};--evg:${stripe(l)}`;
  const inkOn = (c) => { const n = parseInt(c.slice(1), 16); return (n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 > 135 ? '#261D30' : '#fff'; };
  ui.whoDots = (e) => (e.who || []).map((id) => { const c = ui.personColor(id), n = QG.store.personName(id); return `<span class="who-dot" style="background:${c};color:${inkOn(c)}" title="${U.esc(n)}">${U.esc(n.charAt(0).toUpperCase())}</span>`; }).join('');
  const S = () => QG.store.state;
  ui.svcColor = (service) => ui.vivid((S().settings.serviceColors || {})[QG.salonFeed.kind(service)]) || '#8E3FE0';
  ui.icon = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">${P[name] || ''}</svg>`;

  // ---- Messages discrets ----
  ui.toast = (msg, kind = 'info', action) => {
    const zone = document.getElementById('toasts');
    if (!zone) return;
    const el = document.createElement('div');
    el.className = 'toast toast-' + kind;
    el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
    el.innerHTML = `<span>${U.esc(msg)}</span>` + (action ? `<button class="btn-link" type="button">${U.esc(action.label)}</button>` : '');
    if (action) el.querySelector('button').onclick = () => { action.run(); el.remove(); };
    zone.appendChild(el);
    setTimeout(() => el.classList.add('out'), action ? 6500 : 3500);
    setTimeout(() => el.remove(), action ? 7000 : 4000);
  };

  // ---- Fenêtre modale ----
  let lastFocus = null;
  ui.modal = ({ title, body, actions = [], wide = false, onMount, onClose }) => {
    ui.closeModal();
    lastFocus = document.activeElement;
    const root = document.getElementById('modal-root');
    root.innerHTML = `
      <div class="modal-backdrop" data-close="1"></div>
      <div class="modal ${wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <header class="modal-head">
          <h2 id="modal-title">${U.esc(title)}</h2>
          <button type="button" class="icon-btn" data-close="1" aria-label="Fermer">${ui.icon('close')}</button>
        </header>
        <div class="modal-body">${body}</div>
        ${actions.length ? `<footer class="modal-foot">${actions.map((a, i) => `<button type="button" class="btn ${a.kind ? 'btn-' + a.kind : ''}" data-modal-action="${i}">${U.esc(a.label)}</button>`).join('')}</footer>` : ''}
      </div>`;
    root.classList.add('open');
    document.body.classList.add('modal-open');
    const modal = root.querySelector('.modal');
    root.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => { ui.closeModal(); onClose && onClose(); }));
    root.querySelectorAll('[data-modal-action]').forEach((b) => b.addEventListener('click', () => {
      const a = actions[+b.dataset.modalAction];
      const r = a.run ? a.run(modal) : true;
      if (r !== false) ui.closeModal();
    }));
    const first = modal.querySelector('input:not([type=hidden]), select, textarea, button.btn-primary');
    if (onMount) onMount(modal);
    // Ne reprend pas le curseur si on écrit déjà dans la fenêtre.
    setTimeout(() => { if (modal.isConnected && !modal.contains(document.activeElement)) (first || modal).focus(); }, 30);
    return modal;
  };
  ui.closeModal = () => {
    const root = document.getElementById('modal-root');
    if (!root || !root.classList.contains('open')) return;
    root.classList.remove('open');
    root.innerHTML = '';
    document.body.classList.remove('modal-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') ui.closeModal();
    if (e.key === 'Tab') {
      const modal = document.querySelector('#modal-root.open .modal');
      if (!modal) return;
      const f = [...modal.querySelectorAll('button, input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  // Confirmation (remplace window.confirm, plus lisible et accessible).
  ui.confirm = ({ title, message, confirmLabel = 'Confirmer', danger = false, onConfirm }) => {
    ui.modal({
      title,
      body: `<p class="lead-text">${message}</p>`,
      actions: [
        { label: 'Annuler' },
        { label: confirmLabel, kind: danger ? 'danger' : 'primary', run: () => { onConfirm(); } }
      ]
    });
  };

  // ---- Champs de formulaire ----
  ui.field = (label, input, hint) => `<label class="field"><span class="field-label">${label}</span>${input}${hint ? `<span class="field-hint">${hint}</span>` : ''}</label>`;
  ui.select = (name, options, value, attrs = '') =>
    `<select name="${name}" ${attrs}>${options.map((o) => `<option value="${U.esc(o.value)}" ${String(o.value) === String(value == null ? '' : value) ? 'selected' : ''}>${U.esc(o.label)}</option>`).join('')}</select>`;
  // Heure choisie dans une liste de 30 en 30 minutes (plus simple que la roulette du navigateur).
  ui.TIMES = Array.from({ length: 36 }, (_, i) => U.toHHMM(360 + i * 30)); // 06:00 → 23:30
  ui.timeSelect = (name, value, attrs = '') => {
    const v = U.isHHMM(value || '') ? value : '';
    const list = ui.TIMES.includes(v) || !v ? ui.TIMES : ui.TIMES.concat([v]).sort();
    return `<select ${name ? `name="${name}"` : ''} class="time-select" ${attrs}>${list.map((t) => `<option value="${t}" ${t === v ? 'selected' : ''}>${t.replace(':', ' h ')}</option>`).join('')}</select>`;
  };
  // Heure libre : un menu pour l'heure, un pour les minutes (de 5 en 5). La valeur « HH:MM » est dans le champ caché `name`.
  ui.timePick = (name, value) => {
    const v = U.isHHMM(value || '') ? value : '09:00'; const [h, mi] = v.split(':');
    const mins = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0')); if (!mins.includes(mi)) mins.push(mi);
    return `<span class="tpick"><select data-tp="h" aria-label="Heure">${Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map((x) => `<option value="${x}" ${x === h ? 'selected' : ''}>${+x} h</option>`).join('')}</select>
      <select data-tp="m" aria-label="Minutes">${mins.sort().map((x) => `<option value="${x}" ${x === mi ? 'selected' : ''}>${x}</option>`).join('')}</select><input type="hidden" name="${name}" value="${v}"></span>`;
  };
  ui.wireTimePick = (root) => root.querySelectorAll('.tpick').forEach((w) => {
    const h = w.querySelector('[data-tp=h]'), mi = w.querySelector('[data-tp=m]'), inp = w.querySelector('input');
    const up = () => { inp.value = h.value + ':' + mi.value; inp.dispatchEvent(new Event('change', { bubbles: true })); };
    h.addEventListener('change', up); mi.addEventListener('change', up);
    inp.setTime = (val) => { const [a, b] = val.split(':'); h.value = a; if (![...mi.options].some((o) => o.value === b)) mi.insertAdjacentHTML('beforeend', `<option value="${b}">${b}</option>`); mi.value = b; inp.value = val; };
  });
  ui.formData = (root) => {
    const o = {};
    root.querySelectorAll('[name]').forEach((el) => {
      if (el.type === 'checkbox') {
        if (el.dataset.multi) { (o[el.name] = o[el.name] || []); if (el.checked) o[el.name].push(el.value); }
        else o[el.name] = el.checked;
      } else if (el.type === 'radio') {
        if (el.checked) o[el.name] = el.value; else if (!(el.name in o)) o[el.name] = '';
      } else o[el.name] = el.value;
    });
    return o;
  };

  // Pastilles à choix unique, cliquables d'un doigt ; un 2e clic sur la pastille choisie la décoche.
  ui.chipRadios = (name, opts, value, label) => `<div class="chip-radios" role="radiogroup" aria-label="${U.esc(label || name)}">${opts.map((o) =>
    `<label class="chip-radio" ${o.color ? `style="--dc:${U.esc(o.color)}"` : ''}><input type="radio" name="${name}" value="${U.esc(o.value)}" ${String(o.value) === String(value || '') ? 'checked' : ''}><span>${U.esc(o.label)}</span></label>`).join('')}</div>`;
  // Un membre invité ne voit pas les domaines du travail (sauf si l'élément ouvert en fait déjà partie).
  ui.domains = (keep) => QG.store.state.settings.domains.filter((d) => !(QG.isMember && QG.isMember()) || d.id === keep || !(d.pro || /^freya/.test(d.id) || d.id === 'bienetre'));
  ui.domainChips = (value) => ui.chipRadios('domainId', ui.domains(value).map((d) => ({ value: d.id, label: d.name, color: d.color })), value, 'Domaine');
  ui.sizeChips = (value) => ui.chipRadios('size', QG.store.SIZES.map((z) => ({ value: z.value, label: z.label })), value, 'Taille');
  document.addEventListener('pointerdown', (e) => { const i = e.target.closest && e.target.closest('.chip-radio'); if (i) { const r = i.querySelector('input'); r.dataset.was = r.checked ? '1' : ''; } });
  document.addEventListener('click', (e) => {
    const r = e.target; if (!r || r.type !== 'radio' || !r.closest('.chip-radios')) return;
    if (r.dataset.was === '1') { r.checked = false; r.dispatchEvent(new Event('change', { bubbles: true })); }
    r.dataset.was = '';
  });
  // Saisie rapide d'une tâche : quand, étoile, importante — tout en un clic, pour ne pas y revenir.
  const nextSat = () => { const t = U.today(); let d = U.addDays(t, 1); while (U.weekday(d) !== 6) d = U.addDays(d, 1); return d; };
  ui.whenChips = (preset) => `<div class="when-row">${ui.chipRadios('when', [
      { value: 'today', label: 'Aujourd’hui' }, { value: 'tomorrow', label: 'Demain' }, { value: 'saturday', label: 'Samedi' }, { value: 'other', label: 'Autre date' }], preset || '', 'Quand')}
    <input type="date" name="whenDate" class="when-date" hidden aria-label="Date choisie"></div>`;
  ui.flagChecks = () => `<div class="flag-checks">
      <label class="check"><input type="checkbox" name="star"><span>${ui.icon('star', 'ic-inline')} Dans mes 3 priorités</span></label>
      <label class="check"><input type="checkbox" name="important"><span>Importante</span></label></div>`;
  ui.readQuick = (d) => {
    const t = U.today();
    const map = { today: t, tomorrow: U.addDays(t, 1), saturday: nextSat(), other: /^\d{4}-\d{2}-\d{2}$/.test(d.whenDate || '') ? d.whenDate : null };
    let plannedDate = map[d.when] || null;
    let starDate = null;
    if (d.star) {
      plannedDate = plannedDate || t;
      const n = QG.store.state.tasks.filter((x) => x.starDate === plannedDate && x.ownerId === QG.store.state.settings.currentPerson && x.status !== 'terminee').length;
      if (n < 3) starDate = plannedDate; else ui.toast('Déjà 3 priorités ce jour-là : tâche ajoutée sans étoile.', 'info');
    }
    const me = QG.store.state.settings.currentPerson || 'moi';
    const fam = d.famille ? { withIds: QG.store.state.settings.people.map((p) => p.id).filter((x) => x !== me), domainId: d.domainId || 'famille', inbox: false } : {};
    return Object.assign({ plannedDate, starDate, priority: d.important ? 'haute' : 'normale' }, fam);
  };
  // « Autre date » affiche le calendrier ; il se cache sinon.
  document.addEventListener('change', (e) => {
    const r = e.target; if (!r || r.name !== 'when') return;
    const row = r.closest('.when-row'); if (!row) return;
    const inp = row.querySelector('.when-date'); const other = row.querySelector('input[name=when][value=other]').checked;
    inp.hidden = !other; if (other) { inp.focus(); try { inp.showPicker && inp.showPicker(); } catch (_) { /* rien */ } }
  });
  // En-tête de page commun : petit mot calligraphié, grand titre, chiffres en bulles, boutons.
  ui.pageHead = ({ eyebrow = '', title = '', stats = [], actions = '' }) => `<header class="thead page-head2">
      <div><p class="eyebrow">${U.esc(eyebrow.toLowerCase())}</p><h1>${title}</h1></div>
      ${stats.length || actions ? `<div class="thead-r">${stats.length ? `<div class="tstats">${stats.map((x, i) => `<${x.href ? `a href="${x.href}"` : 'div'} class="tst tst-${x.tone || ['sort', 'today', 'done'][i % 3]}"><b>${U.esc(String(x.n))}</b><span>${U.esc(x.label)}</span></${x.href ? 'a' : 'div'}>`).join('')}</div>` : ''}${actions}</div>` : ''}
    </header>`;
  ui.DOMAIN_ICON = { 'freya-salon': 'polish', 'freya-formation': 'school', 'freya-reseaux': 'cam', maison: 'home', famille: 'users', cuisine: 'pot', finances: 'wallet', bienetre: 'leaf', perso: 'star' };
  ui.domainIcon = (id) => ui.DOMAIN_ICON[id] || 'list';
  ui.domainOptions = (withNone = true) => {
    return (withNone ? [{ value: '', label: '— Non classé —' }] : []).concat(ui.domains().map((d) => ({ value: d.id, label: d.name })));
  };
  // Adultes seulement : sélecteur « Je suis » (les enfants n'ont pas de programme du jour).
  ui.adultOptions = () => QG.store.state.settings.people.filter((p) => !p.kid).map((p) => ({ value: p.id, label: p.name }));
  ui.personOptions = () => QG.store.state.settings.people.map((p) => ({ value: p.id, label: p.name }));
  ui.projectOptions = () => [{ value: '', label: '— Aucun —' }].concat(QG.store.state.projects.filter((p) => p.status !== 'termine').map((p) => ({ value: p.id, label: (p.chantier ? 'Chantier · ' : '') + p.name })));

  ui.domainChip = (id) => {
    const d = QG.store.domain(id);
    if (!d) return '';
    return `<span class="chip chip-domain" style="--dc:${U.esc(d.color)}">${U.esc(d.name)}</span>`;
  };
  ui.demoBadge = (x) => (x && x.demo ? '<span class="chip chip-demo" title="Donnée fictive, à remplacer">Exemple</span>' : '');
  ui.prioChip = (p) => (p === 'haute' ? '<span class="chip chip-prio">Priorité haute</span>' : p === 'basse' ? '<span class="chip chip-soft">Priorité basse</span>' : '');
  ui.dueChip = (t) => {
    if (!t.dueDate) return '';
    const d = U.diffDays(U.today(), t.dueDate);
    const late = d < 0 && t.status !== 'terminee';
    return `<span class="chip ${late ? 'chip-late' : d <= 2 ? 'chip-soon' : ''}">${ui.icon('flag')}${late ? 'En retard · ' : ''}${U.esc(U.cap(U.relDay(t.dueDate)))}</span>`;
  };

  // Télécharger un fichier généré.
  ui.download = (filename, text, type = 'application/json') => {
    const blob = new Blob([text], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };

  // ---------- Mouvement ----------
  // Réglage « Animations » : auto (suit l'ordinateur), on (toujours), off (aucune).
  ui.motionOK = () => {
    const m = (QG.store && QG.store.state && QG.store.state.settings.motion) || 'auto';
    if (m === 'on') return true;
    if (m === 'off') return false;
    return !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  };
  // Petite gerbe d'étincelles aux couleurs de l'appli, depuis un point de l'écran.
  ui.sparks = (x, y, opts = {}) => {
    if (!ui.motionOK() || !document.body.animate) return;
    const n = opts.n || 12, dist = opts.dist || 46;
    const colors = ['#89669E', '#C2A8D4', '#E8A98F', '#D9B26F', '#50365E', '#B5487A'];
    for (let i = 0; i < n; i++) {
      const sp = document.createElement('span');
      sp.className = 'qg-spark' + (i % 3 === 0 ? ' is-line' : '');
      sp.style.left = x + 'px'; sp.style.top = y + 'px'; sp.style.background = colors[i % colors.length];
      document.body.appendChild(sp);
      const ang = (Math.PI * 2 * i) / n + Math.random() * 0.5;
      const d = dist * (0.65 + Math.random() * 0.6);
      const rot = (ang * 180) / Math.PI + 90;
      sp.animate([
        { transform: `translate(-50%,-50%) rotate(${rot}deg) scale(.4)`, opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(ang) * d}px), calc(-50% + ${Math.sin(ang) * d}px)) rotate(${rot}deg) scale(1)`, opacity: 1, offset: 0.55 },
        { transform: `translate(calc(-50% + ${Math.cos(ang) * d * 1.25}px), calc(-50% + ${Math.sin(ang) * d * 1.25 + 14}px)) rotate(${rot}deg) scale(.6)`, opacity: 0 }
      ], { duration: 700 + Math.random() * 300, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => sp.remove();
    }
  };
  // Les nombres [data-count] défilent de leur ancienne valeur à la nouvelle.
  ui.countUp = (root) => {
    root.querySelectorAll('[data-count]').forEach((el) => {
      const to = +el.dataset.count, from = +(el.dataset.from || 0);
      const fmt = el.dataset.fmt === 'euro' ? (v) => U.fmtEuro(Math.round(v)) : (v) => String(Math.round(v));
      if (!ui.motionOK() || from === to) { el.textContent = fmt(to); return; }
      const t0 = performance.now(), dur = 900;
      const step = (t) => { const k = Math.min(1, (t - t0) / dur); const e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
      el.textContent = fmt(from); requestAnimationFrame(step);
    });
  };

  QG.ui = ui;
})(window.QG);
/* « Famille (tous) » : coche ou décoche toutes les personnes d'un coup (fiche rendez-vous, fiche tâche). */
document.addEventListener('change', (e) => {
  const all = e.target.closest && e.target.closest('[data-who-all]');
  const box = e.target.closest && e.target.closest('.inline-checks');
  if (!box) return;
  const items = [...box.querySelectorAll('input[type=checkbox]:not([data-who-all])')];
  if (all) { items.forEach((i) => { i.checked = all.checked; }); return; }
  const a = box.querySelector('[data-who-all]'); if (a) a.checked = items.length && items.every((i) => i.checked);
});
