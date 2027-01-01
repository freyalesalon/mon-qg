/* Mon QG — poubelle à négatif : retourne une phrase négative en phrase positive, au présent, à la première personne.
   Règles simples, sans IA : expressions toutes faites, retrait de la négation, mots inversés, puis une phrase boost
   du même thème tirée des phrases du vision board. Logique pure, testée dans tests/unit.js. */
(function (QG) {
  'use strict';
  const R = {};
  const low = (s) => s.toLowerCase();

  // Expressions entières, remplacées avant tout le reste (la phrase négative telle qu'on la dit).
  const IDIOMS = [
    [/\b(?:je n['’]en|j['’]en) peux plus\b(?:\s+d[ue']\s*[^.,;!?]+)?/gi, 'j’ai encore de la ressource, et je la dose'],
    [/\bje (?:ne )?fais rien\b(?:\s+de\s+(?:ma|mes|mon)\s+[^.,;!?]+)?/gi, 'je fais ce qui compte, et ça suffit'],
    [/\bje (?:ne )?sers à rien\b/gi, 'je compte'],
    [/\bj['’]?ai (?:la )?flemme\b|\bj['’]ai pas envie\b|\bje n['’]ai pas envie\b/gi, 'j’ai l’élan'],
    [/\bje (?:ne )?vais (?:jamais )?y arriver\b|\bj['’]y arriverai jamais\b|\bje n['’]y arriverai jamais\b/gi, 'j’y arrive'],
    [/\bje suis (?:à la ramasse|au bout du rouleau|à bout)\b/gi, 'je reprends la main'],
    [/\bpersonne ne (?:me |m['’])?comprend\b/gi, 'je me comprends, et ça suffit pour avancer'],
    [/\bpersonne ne m['’]aime\b/gi, 'je suis aimée'],
    [/\b(?:je suis |j['’]suis )?(?:trop )?en retard\b/gi, 'je suis pile dans mon timing'],
    [/\bje procrastine\b/gi, 'j’agis'],
    [/\bje me sens mal\b/gi, 'je me sens bien'],
    [/\bça va mal\b/gi, 'ça va bien'],
    [/\bj['’]ai peur\b/gi, 'j’ai hâte'],
    [/\bj['’]ai honte\b/gi, 'je suis fière'],
    [/\bje culpabilise\b/gi, 'je m’autorise'],
    [/\bje doute\b/gi, 'je sais'],
    [/\bje stresse\b/gi, 'je gère'],
    [/\bje galère\b/gi, 'je trace ma route'],
    [/\bj['’]échoue\b/gi, 'je réussis'],
    [/\bje rate\b/gi, 'je réussis'],
    [/\btrop tard\b/gi, 'pile au bon moment'],
    [/\btrop dur\b|\btrop difficile\b/gi, 'à ma portée'],
    [/\bpas d['’]argent\b/gi, 'de l’argent qui arrive'],
    [/\bpas le temps\b/gi, 'le temps qu’il faut']
  ];
  // Mots inversés (après le retrait de la négation).
  const SWAPS = [
    ['nulle', 'douée'], ['nul', 'doué'], ['incapable', 'capable'], ['inutile', 'utile'], ['moche', 'belle'], ['grosse', 'belle'],
    ['perdue', 'alignée'], ['débordée', 'organisée'], ['dépassée', 'aux commandes'], ['épuisée', 'pleine d’énergie'], ['crevée', 'pleine d’énergie'],
    ['fatiguée', 'pleine d’énergie'], ['seule', 'entourée'], ['triste', 'en paix'], ['faible', 'forte'], ['lente', 'efficace'],
    ['paresseuse', 'motivée'], ['fauchée', 'en pleine abondance'], ['pauvre', 'riche'], ['ratée', 'réussie'], ['déçue', 'fière'],
    ['bloquée', 'libre'], ['coincée', 'libre'], ['jalouse', 'inspirée'], ['moyenne', 'excellente'], ['banale', 'unique'],
    ['impossible', 'possible'], ['difficile', 'faisable'], ['compliqué', 'simple'], ['compliquée', 'simple'], ['échec', 'succès'],
    ['déteste', 'aime'], ['me frustre', 'me pousse'], ['m’angoisse', 'me donne de l’élan'], ["m'angoisse", 'me donne de l’élan'],
    ['me stresse', 'me stimule'], ['m’épuise', 'me fait grandir'], ["m'épuise", 'me fait grandir'], ['me fait peur', 'm’attire'],
    ['me démotive', 'me motive'], ['me saoule', 'me motive'], ['me bloque', 'me lance'], ['frustrée', 'motivée'], ['stressée', 'sereine'],
    ['angoissée', 'sereine'], ['en colère', 'en paix'], ['énervée', 'posée'], ['vide', 'pleine'], ['nulle part', 'partout']
  ];
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // Retire la négation d'une proposition : « je ne suis pas » → « je suis », « je me sens pas » → « je me sens ».
  const unNegate = (s) => {
    let out = s;
    // « ne … pas/jamais/plus » ; « rien » devient « tout »
    out = out.replace(/\b(ne|n['’])\s*([^.,;!?]*?)\s+(pas|jamais|plus|guère)\b\s*/gi, (m, ne, mid) => mid + ' ');
    out = out.replace(/\b(ne|n['’])\s*([^.,;!?]*?)\s+rien\b/gi, (m, ne, mid) => mid + ' tout');
    // Négation orale sans « ne » : « je me sens pas », « j'arrive pas à »
    out = out.replace(/\b(je|j['’]|on)\b([^.,;!?]*?)\s+(pas|jamais)\b\s*/gi, (m, p, mid) => p + mid + ' ');
    // élision rétablie : « je ai » → « j’ai »
    out = out.replace(/\bje\s+([aeéèêiouhy])/gi, (m, v) => 'j’' + v);
    return out.replace(/\s{2,}/g, ' ').trim();
  };

  // Phrase retournée, seulement pour une phrase courte et simple (une seule proposition, à la 1re personne).
  // Sur une phrase longue, l'inversion mot à mot donne du charabia : on renvoie '' et on répond avec R.answer.
  R.simple = (src) => {
    const t = src.replace(/[.!?…]+$/, '').trim();
    return /^(je|j['’])/i.test(t) && !/[,;:]|\s(que|qu['’]|mais|parce|car|alors|quand|si)\s/i.test(' ' + t + ' ') && t.split(/\s+/).length <= 10;
  };
  R.flip = (text) => {
    const src = String(text || '').trim();
    if (!src || !R.simple(src)) return '';
    let s = ' ' + src.replace(/\s+/g, ' ') + ' ';
    IDIOMS.forEach(([re, rep]) => { s = s.replace(re, rep); });
    s = unNegate(s);
    // « pas assez douée » → « douée » ; « trop grosse » → « belle » (le « trop » / « assez » tombent avec le mot inversé)
    s = s.replace(/\b(suis|me sens|sens|être)\s+assez\s+(?=[a-zéèêàâîôûç])/gi, '$1 ');
    SWAPS.forEach(([a, b]) => { s = s.replace(new RegExp(`(^|[\\s'’])(?:trop\\s+|tellement\\s+|si\\s+)?${escRe(a)}(?=[\\s.,;!?]|$)`, 'gi'), (m, pre) => pre + b); });
    s = s.replace(/\s+([.,;!?])/g, '$1').trim().replace(/[.!?…]+$/, '');
    if (!s || low(s) === low(src.replace(/[.!?…]+$/, ''))) return '';
    return s.charAt(0).toUpperCase() + s.slice(1) + '.';
  };

  // Réponses écrites à l'avance, par sujet : toujours du vrai français, au présent, à la 1re personne.
  const ANSWERS = {
    legitimite: { re: /hauteur|légitim|imposteur|pas assez|nulle?\b|incapable|pas capable|douée?|niveau|compar|valeur|mérit/gi, theme: 'reussite', list: [
      'Je suis à la hauteur de mes ambitions : je les ai choisies parce que j’en suis capable.',
      'Je suis légitime. Mon travail parle pour moi.',
      'Je n’ai pas besoin d’être parfaite pour être excellente.',
      'Je me compare à celle que j’étais hier, et je la dépasse.'] },
    peur: { re: /peur|rate|rater|raté|échou|échec|foir|plant|risqu|lancer|oser|angoiss/gi, theme: 'reussite', list: [
      'Mes ambitions sont plus grandes que mes peurs.',
      'J’y vais. Ce qui doit marcher marche, et le reste m’apprend.',
      'Je passe à l’action, la confiance suit.',
      'Je préfère essayer et ajuster que rester à attendre : j’avance.'] },
    fatigue: { re: /fatigu|épuis|crev|débord|dépass|trop de choses|charge|bout|souffl|peux plus|vidée/gi, theme: 'serenite', list: [
      'Je garde l’essentiel et je lâche le reste : c’est suffisant.',
      'Je me repose sans culpabiliser : c’est comme ça que je tiens la distance.',
      'Je fais une chose à la fois, et je la fais bien.'] },
    argent: { re: /argent|fric|thune|payer|factur|dette|fauch|pauvre|cher|budget|banque|€|prix|tarif|découvert/gi, theme: 'argent', list: [
      'L’argent circule vers moi : mes prix reflètent ma valeur.',
      'Je construis ma sécurité financière, euro après euro, et ça avance.',
      'Je mérite d’être bien payée pour ce que je fais.'] },
    temps: { re: /temps|retard|procrastin|flemme|finir|fini|repouss|traîn|commenc|jamais le temps/gi, theme: 'reussite', list: [
      'Je commence maintenant, petit : dix minutes suffisent pour lancer la machine.',
      'Je finis ce que je commence, une chose après l’autre.',
      'Je suis pile dans mon timing.'] },
    corps: { re: /poids|kilo|grosse|moche|corps|miroir|ventre|cuisses|maigrir/gi, theme: 'bonheur', list: [
      'Je suis belle aujourd’hui, pas dans dix kilos.',
      'Je prends soin de mon corps, et il me le rend.',
      'Mon corps me porte chaque jour : je le respecte.'] },
    pro: { re: /cliente|salon|réserv|agenda vide|formation|stagiaire|insta|réseau|vues|abonné|post|vendre|vend/gi, theme: 'reussite', list: [
      'Mes clientes me trouvent : mon travail parle pour moi.',
      'Mon agenda se remplit de clientes qui me ressemblent.',
      'Chaque post me rapproche des bonnes personnes.'] },
    liens: { re: /seule|personne ne|comprend|famille|enfant|mari|conjoint|mère|maman|dispute|aime pas|soutien/gi, theme: 'bonheur', list: [
      'Je fais de mon mieux, et mon mieux est largement suffisant.',
      'Je suis entourée de gens qui comptent, et je compte pour eux.'] },
    colere: { re: /frustr|énerv|colère|marre|saoul|injust|agac/gi, theme: 'serenite', list: [
      'Ma frustration me montre ce que je veux vraiment : j’y vais.',
      'Je transforme ce qui m’agace en carburant.'] }
  };
  const DEFAULT_ANSWERS = ['Je laisse ça dans la boîte et je repars plus légère.', 'Je choisis ce que je pense de moi, et je choisis le meilleur.'];
  // Sujet dominant (le plus de mots repérés ; à égalité, l'ordre ci-dessus).
  R.topic = (text) => {
    const t = String(text || ''); let best = null, n = 0;
    Object.entries(ANSWERS).forEach(([k, a]) => { const m = (t.match(a.re) || []).length; if (m > n) { n = m; best = k; } });
    return best;
  };
  R.answer = (text, avoid) => {
    const k = R.topic(text); const list = (k ? ANSWERS[k].list : DEFAULT_ANSWERS).filter((x) => x !== avoid);
    return list[Math.floor(Math.random() * list.length)] || '';
  };
  R.answerTheme = (text) => { const k = R.topic(text); return k ? ANSWERS[k].theme : R.theme(text); };

  // Thème de la phrase, pour choisir la phrase boost.
  const THEME_WORDS = {
    argent: /argent|fric|thune|sous\b|payer|paie|factur|dette|fauch|pauvre|cher|budget|compte|banque|€|riche|prix|tarif/i,
    serenite: /stress|angoiss|fatigu|épuis|crev|débord|dépass|peur|temps|retard|calme|dorm|charge|bout|souffl|repos/i,
    bonheur: /triste|seule|famille|enfant|mari|conjoint|amour|aim|corps|poids|kilo|moche|grosse|belle|heureu|joie|vie\b/i,
    reussite: /travail|cliente|salon|formation|vend|projet|ambition|réuss|échec|rate|business|insta|réseau|post|hauteur|légitim|nul|capable|niveau|objectif|finir/i
  };
  R.theme = (text) => {
    const t = String(text || '');
    for (const k of ['argent', 'bonheur', 'serenite', 'reussite']) if (THEME_WORDS[k].test(t)) return k;
    return 'reussite';
  };

  // Phrase boost du même thème (parmi les phrases du vision board, sauf celles masquées), tirée au hasard.
  R.boost = (vision, theme, avoid) => {
    const all = QG.affirm ? QG.affirm.all(vision || {}) : [];
    const pool = all.filter((x) => x.theme === theme && x.text !== avoid);
    const list = pool.length ? pool : all;
    return list.length ? list[Math.floor(Math.random() * list.length)].text : '';
  };
  QG.reframe = R;
})(window.QG);
