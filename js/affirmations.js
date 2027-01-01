/* Mon QG — phrases du jour : argent, bonheur, sérénité, réussite.
   Une phrase différente chaque jour (ordre mélangé, stable pour une date), les thèmes alternent.
   Tes propres phrases s'ajoutent à la liste ; celles que tu masques ne reviennent plus. */
(function (QG) {
  'use strict';
  const U = QG.U;
  const THEMES = {
    argent: { label: 'Argent', tone: 'gold' },
    bonheur: { label: 'Bonheur', tone: 'peach' },
    serenite: { label: 'Sérénité', tone: 'rose' },
    reussite: { label: 'Réussite', tone: 'plum' }
  };
  const BASE = {
    argent: [
      "J’annonce mon prix sans trembler et je l’encaisse sans m’excuser.",
      "L’argent vient à moi facilement, parce que je crée une valeur énorme.",
      "Je pense grand. Mon chiffre du mois est écrit et je fonce vers lui.",
      "Je reçois avec évidence : les clientes, l’argent, les opportunités affluent.",
      "Mon compte en banque grossit chaque jour, et je trouve ça normal.",
      "Je veux être riche, je l’assume et je le deviens.",
      "Mon agenda est plein de clientes qui paient le juste prix et qui reviennent.",
      "Je vends mes formations avec fierté : mon savoir vaut de l’or.",
      "Chaque pose que je réalise me rapporte plus que la précédente.",
      "Je suis une femme d’affaires. Je décide, je facture, j’encaisse.",
      "L’abondance est mon état naturel. Je la vis dès maintenant.",
      "Je lâche la peur de manquer. Ma vie est remplie de ressources.",
      "Mes tarifs montent et mes clientes suivent, parce que je le vaux.",
      "L’argent aime ma façon de travailler et il revient toujours.",
      "Je dis non à ce qui me coûte et oui à ce qui me rapporte.",
      "Je suis payée pour mon talent, mon expertise et mon exigence.",
      "J’attire des clientes qui investissent dans la qualité, sans négocier.",
      "Mes revenus dépassent mes dépenses et l’écart s’agrandit chaque mois.",
      "Je suis à l’aise avec les gros chiffres. Ils sont faits pour moi.",
      "Ma formation affiche complet et la liste d’attente s’allonge.",
      "J’investis en moi et ça me rapporte au centuple.",
      "Je mérite l’argent que je gagne, et j’en gagne toujours plus.",
      "Je parle d’argent avec aisance, sans gêne et sans détour.",
      "Ma vie de femme riche n’est pas un rêve : je suis en train de la vivre.",
      "Chaque euro que je reçois m’en ramène d’autres.",
      "Je crée plusieurs sources de revenus et elles grandissent toutes.",
      "Je suis la référence que les clientes cherchent et pour qui elles paient.",
      "Je suis libre financièrement, et chaque jour me le confirme.",
      "Mon salon est rentable, mes formations sont rentables, je suis rentable.",
      "Je prends ma part sans demander la permission."
    ],
    bonheur: [
      "Je laisse derrière moi ce qui me retient. Je deviens la femme que ma vision exige.",
      "Je suis heureuse maintenant, pas plus tard.",
      "Ma vie me ressemble et je la façonne chaque jour.",
      "Je rayonne, et les bonnes personnes viennent à moi.",
      "Je ris fort, je vis fort, j’aime fort.",
      "Je suis fière de ce que j’ai construit, et le meilleur arrive.",
      "Je choisis la joie, je la provoque, je la partage.",
      "Mes enfants voient une mère qui ose, et ça les rend forts.",
      "Je suis entourée de gens qui me tirent vers le haut.",
      "Je vis la vie que j’ai choisie, pas celle qu’on attendait de moi.",
      "Mon énergie est contagieuse : là où j’entre, ça s’illumine.",
      "Je m’offre ce qui me fait vibrer, sans culpabilité.",
      "Je suis exactement là où je dois être, et je vais encore plus loin.",
      "Chaque matin m’apporte une nouvelle raison de sourire.",
      "Je profite de chaque moment avec ceux que j’aime.",
      "Je suis la femme que j’admirais avant.",
      "Ma maison est pleine de vie, de rires et de projets.",
      "Je célèbre chaque victoire, petite ou grande.",
      "Je suis reconnaissante, et ma gratitude attire encore plus.",
      "Je fais ce que j’aime et je suis payée pour ça.",
      "Je me sens belle, forte et pleinement moi.",
      "Je reste moi-même en grandissant : c’est ma plus grande force.",
      "Je crée des souvenirs inoubliables avec ma famille.",
      "Je vis pleinement, sans attendre le moment parfait.",
      "Mon couple, ma famille, mon métier : tout s’aligne.",
      "Je suis libre d’être qui je veux, et je le suis.",
      "Ma vie est une aventure, et j’en suis l’héroïne.",
      "Je ne m’excuse plus d’être heureuse et ambitieuse.",
      "Je mérite le bonheur que je vis, et je le vis à fond.",
      "Le meilleur de ma vie, c’est maintenant."
    ],
    serenite: [
      "Je sais recevoir sans répondre à mes doutes.",
      "Je suis calme parce que je suis sûre de moi.",
      "Rien ne me déstabilise : je sais où je vais.",
      "Je garde le contrôle, quoi qu’il arrive.",
      "Je ne doute plus. J’avance.",
      "Ma confiance est solide comme un roc.",
      "Je suis maîtresse de mon temps et de mes choix.",
      "Les obstacles se dissolvent devant ma détermination.",
      "Je tranche vite et je ne reviens pas en arrière.",
      "Je suis en paix avec mes ambitions.",
      "Mon esprit est clair, mes décisions sont nettes.",
      "Je suis protégée, guidée et soutenue dans tout ce que j’entreprends.",
      "Je n’ai rien à prouver : je sais ce que je vaux.",
      "La pression glisse sur moi. Je reste concentrée.",
      "Je fais confiance au chemin, et le chemin me fait confiance.",
      "Je pose mes limites avec assurance, et elles sont respectées.",
      "Je suis le calme au milieu de la tempête.",
      "Tout se met en place pour moi, au bon moment.",
      "Je suis alignée : ce que je pense, je le dis, je le fais.",
      "Mon avenir est sûr parce que je le construis.",
      "Je laisse partir ce qui ne m’appartient plus.",
      "Je suis sereine, parce que je suis prête.",
      "Je ne subis rien : je choisis.",
      "Ma force intérieure est inépuisable.",
      "Je suis stable, ancrée et inarrêtable.",
      "Les critiques ne m’atteignent pas : je trace ma route.",
      "Je suis en sécurité dans ma réussite.",
      "Ma réussite arrive sans douleur ni difficulté.",
      "Je suis sûre de moi, de mon travail et de mes choix.",
      "Je suis pleinement en paix avec la femme que je deviens."
    ],
    reussite: [
      "Mes ambitions sont plus grandes que mes peurs.",
      "Je crois en moi, parce que c’est mon heure de réussite.",
      "Je suis prête à recevoir, sans perdre ce qui fait que je suis moi.",
      "Je fonce. Personne ne m’arrête.",
      "Je suis la meilleure version de moi-même, et je monte encore.",
      "Ce que je décide, je le réalise.",
      "Je transforme chaque idée en action et chaque action en résultat.",
      "Je suis inarrêtable quand je décide.",
      "Mon salon est une référence, et mon nom circule.",
      "Je suis la formatrice qu’on recommande et qu’on attend.",
      "Je réussis parce que je m’en donne les moyens, chaque jour.",
      "Je finis ce que je commence, et je le fais avec brio.",
      "Je suis visible, audacieuse et impossible à ignorer.",
      "Mes contenus touchent, convertissent et font grandir ma communauté.",
      "Je joue dans la cour des grandes, et j’y ai ma place.",
      "Je suis la patronne de ma vie et de mon business.",
      "Chaque jour me rapproche de ma vision, à toute vitesse.",
      "Je prends ma place, toute ma place.",
      "J’ose ce que les autres n’osent pas.",
      "Mon travail parle pour moi, et il parle fort.",
      "Je suis faite pour réussir, et je le prouve.",
      "Je relève les défis avec appétit.",
      "Ma discipline construit mon empire.",
      "Je suis en train de bâtir quelque chose de grand.",
      "Je gagne, et je gagne encore.",
      "Je dépasse mes objectifs les uns après les autres.",
      "Je suis l’exemple que je voulais voir.",
      "Ma vision est claire et je la rends réelle.",
      "Je suis déjà la femme qui a réussi. Le reste suit.",
      "Mon succès est inévitable."
    ]
  };
  const A = { THEMES };
  // Mélange stable (graine) pour que chaque jour ait sa phrase sans répétition avant d'avoir tout vu.
  const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  A.all = (v) => {
    const themes = (v.themes && v.themes.length ? v.themes : Object.keys(THEMES));
    const hidden = new Set(v.hidden || []);
    const out = [];
    themes.forEach((th) => (BASE[th] || []).forEach((text, i) => { const id = `${th}-${i}`; if (!hidden.has(id)) out.push({ id, theme: th, text }); }));
    (v.custom || []).forEach((c) => { if (!hidden.has(c.id) && (!c.theme || themes.includes(c.theme) || !THEMES[c.theme])) out.push({ id: c.id, theme: c.theme || 'reussite', text: c.text, mine: true }); });
    return out;
  };
  // Ordre du cycle : on alterne les thèmes (argent, bonheur, sérénité, réussite…), chaque liste mélangée une fois.
  A.cycle = (v) => {
    const list = A.all(v); const by = {};
    list.forEach((x) => { (by[x.theme] = by[x.theme] || []).push(x); });
    const rnd = seeded(20261224);
    Object.values(by).forEach((arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } });
    const keys = Object.keys(by); const out = [];
    for (let i = 0; out.length < list.length; i++) keys.forEach((k) => { if (by[k][i]) out.push(by[k][i]); });
    return out;
  };
  // Phrase d'un jour donné (offset = phrases suivantes avec les flèches).
  A.forDay = (v, date, offset = 0) => {
    const c = A.cycle(v); if (!c.length) return null;
    const n = Math.floor(new Date(date + 'T12:00:00Z').getTime() / 86400000);
    return c[(((n + offset) % c.length) + c.length) % c.length];
  };
  A.base = BASE;
  QG.affirm = A;
})(window.QG);
