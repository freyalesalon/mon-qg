/* Mon QG — cuisine (phase 3) : recettes, menus de la semaine, liste de courses générée.
   Logique pure, testée dans tests/unit.js. Pas d'inventaire des placards (volontaire). */
(function (QG) {
  'use strict';
  const U = QG.U;
  const K = {};
  K.SLOTS = [['dejeuner', 'Midi'], ['diner', 'Soir']];
  K.CATEGORIES = ['Plat', 'Entrée', 'Dessert', 'Soupe', 'Salade', 'Gâteau / goûter', 'Petit-déjeuner', 'Sauce', 'Boisson'];
  K.empty = () => ({ recipes: [], menus: {}, shopping: {}, prefs: { exclusions: [], defaultServings: 4, notes: '', cook: 'conjoint', cookV: 2, cookTasks: true } });
  K.normRecipe = (r) => Object.assign({ id: U.uid('r'), name: 'Recette', category: 'Plat', servings: 4, prepMin: null, cookMin: null,
    ingredients: [], steps: '', tags: [], notes: [], prepAhead: null, favorite: false, demo: false, createdAt: new Date().toISOString() }, r);

  // ---------- Rangement du livre : six rayons, puis des sous-groupes ----------
  K.MEALS = ['Petit-déjeuner', 'Entrées et apéro', 'Salades et soupes', 'Plats', 'Goûters et desserts', 'Sauces et boissons'];
  const SWEET = /\b(cookies?|tiramisu|brownies?|blondies?|pancakes?|gaufres?|cheesecake|cinnamon rolls?|panna cotta|riz au lait|mousse au chocolat|banana bread|financiers?|madeleines?|donuts?|twix|(gateau|cake|fondant|moelleux|tarte|creme dessert) (au|aux|a la|a l)? ?(chocolat|citron|pommes?|yaourt|vanille|cafe|carottes?|poires?|fraises?|framboises?|myrtilles?|caramel))\b/;
  // La catégorie peut venir d'un import ou être écrite librement : on la ramène à un seul rayon.
  K.mealOf = (r) => { const c = U.norm(r.category); const n = U.norm(String(r.name).replace(/œ/gi, 'oe'));
    if (/petit dej|brunch/.test(c)) return K.MEALS[0];
    if (/dessert|gouter|gateau|biscuit|patisserie|sucre|viennoiserie/.test(c)) return K.MEALS[4];
    if (/sauce|boisson|cocktail|sirop|condiment/.test(c)) return K.MEALS[5];
    if (/entree|aperi|apero|tapas/.test(c)) return K.MEALS[1];
    if (/salade|soupe|veloute/.test(c)) return K.MEALS[2];
    if (r.catSet) return K.MEALS[3];
    // Rangée dans « Plat » faute de mieux : le nom tranche.
    return SWEET.test(n) && !/pommes? de terre|sale/.test(n) ? K.MEALS[4] : /^(salade|soupe|veloute)\b/.test(n) ? K.MEALS[2] : K.MEALS[3]; };
  // Dans l'ordre de priorité : la viande ou le poisson l'emporte sur l'accompagnement.
  const MAINS = [
    ['Poulet et volaille', /\b(poulets?|dindes?|dindonneau|canards?|volailles?|pintades?|magrets?|coquelets?)\b/],
    ['Viandes', /\b(boeufs?|veau|steaks?|bavettes?|paleron|entrecotes?|rumsteck|bolognaise|viande hachee|porcs?|lardons?|jambons?|saucisses?|chorizo|bacon|pancetta|guanciale|travers|merguez|chipolatas?|agneau|mouton|gigot)\b/],
    ['Poissons', /\b(poissons?|saumons?|thon|cabillaud|colin|lieu noir|truites?|sardines?|maquereaux?|crevettes?|gambas|moules|saint jacques|calamars?|surimi|crabe|merlu|dorades?)\b/],
    ['Pâtes', /\b(pates|spaghettis?|tagliatelles?|pennes?|fusillis?|macaronis?|coquillettes?|lasagnes?|gnocchis?|raviolis?|nouilles?|ramens?|linguines?|torsades|farfalles?)\b/],
    ['Riz et céréales', /\b(riz|risotto|semoule|couscous|boulgour|quinoa|polenta|ble|epeautre)\b/],
    ['Pommes de terre', /\b(pommes? de terre|patates?|frites|puree|grenailles?)\b/],
    ['Légumes, œufs et fromage', /\b(lentilles?|pois chiches?|pois casses|haricots? (rouges?|blancs?|noirs?)|houmous|falafels?|oeufs?|omelettes?|legumes?|courgettes?|aubergines?|carottes?|poireaux?|potirons?|potimarrons?|courges?|butternut|brocolis?|choux?|epinards?|champignons?|tomates?|poivrons?|endives?|haricots verts|petits pois|betteraves?|navets?|fenouil|asperges?|concombres?|salades?|oignons?|fromages?|chevre|mozzarella|feta|reblochon|comte|raclette|camembert|burrata|halloumi)\b/]
  ];
  K.MAINS = MAINS.map((m) => m[0]).concat('Autre');
  // « bouillon de poule », « sauce poisson » ou « pâte de curry » ne font pas le plat.
  const aside = (s) => U.norm(String(s).replace(/œ/gi, 'oe')).replace(/\b(bouillons?|fonds?|cubes?|sauces?|vinaigres?|farines?|fecules?|graisses?) (de |d )?(poules?|volailles?|poulets?|boeufs?|veau|legumes?|poissons?|riz|ble|pommes? de terre|canards?|porc|tomates?|huitres?)\b/g, ' ').replace(/\bpates? (de|a|brisees?|feuilletees?|sablees?) ?/g, ' ');
  K.mainAuto = (r) => {
    if (K.mealOf(r) !== K.MEALS[3]) return '';
    const hit = (t) => (MAINS.find((m) => m[1].test(t)) || [])[0];
    return hit(aside(r.name)) || hit((r.ingredients || []).map((i) => aside(i.name)).join(' , ')) || 'Autre';
  };
  // Le choix fait à la main passe devant ; les intitulés de la v3.30 sont repris.
  const OLD = { 'Bœuf et veau': 'Viandes', 'Porc et charcuterie': 'Viandes', Agneau: 'Viandes', 'Poisson et fruits de mer': 'Poissons', 'Riz, semoule et céréales': 'Riz et céréales', 'Légumes secs': 'Légumes, œufs et fromage', 'Œufs': 'Légumes, œufs et fromage', 'Légumes': 'Légumes, œufs et fromage', 'Fromage': 'Légumes, œufs et fromage' };
  K.mainOf = (r) => (K.mealOf(r) === K.MEALS[3] ? OLD[r.main] || r.main || K.mainAuto(r) : '');
  const SWEETS = [
    ['Crèmes et desserts frais', /\b(tiramisu|mousses?|cremes?|riz au lait|flans?|panna cotta|glaces?|sorbets?|verrines?|yaourts?$|ile flottante|salade de fruits|compotes?)\b/],
    ['Cookies et biscuits', /\b(cookies?|biscuits?|sables?|barres?|twix|granola|financiers?|madeleines?|macarons?)\b/],
    ['Brioches, gaufres et crêpes', /\b(brioches?|gaufres?|crepes?|pancakes?|rolls?|beignets?|donuts?|churros|pain perdu)\b/],
    ['Gâteaux et tartes', /\b(gateaux?|cakes?|tartes?|tartelettes?|muffins?|brownies?|blondies?|buches?|bread|moelleux|fondants?|cheesecake|crumbles?|clafoutis|quatre quarts|galettes?|charlottes?|cupcakes?|eclairs?)\b/]
  ];
  K.SWEETS = SWEETS.map((x) => x[0]).concat('Autres douceurs');
  // Sous-groupe à l'intérieur du rayon ('' = pas de sous-groupe).
  K.subOf = (r) => { const m = K.mealOf(r); const n = U.norm(r.name);
    if (m === K.MEALS[3]) return K.mainOf(r);
    if (m === K.MEALS[4]) return /^(cake|gateau|tarte|muffins?)\b/.test(n) ? 'Gâteaux et tartes' : (SWEETS.find((x) => x[1].test(n)) || ['Autres douceurs'])[0];
    if (m === K.MEALS[2]) return /soupe|veloute|potage|bouillon/.test(U.norm(r.category) + ' ' + n) && !/salade/.test(U.norm(r.category)) ? 'Soupes' : 'Salades';
    if (m === K.MEALS[5]) return /boisson|cocktail|sirop|smoothie|the\b|cafe/.test(U.norm(r.category)) ? 'Boissons' : 'Sauces';
    return ''; };
  K.subOrder = (m) => (m === K.MEALS[3] ? K.MAINS : m === K.MEALS[4] ? K.SWEETS : m === K.MEALS[2] ? ['Salades', 'Soupes'] : m === K.MEALS[5] ? ['Sauces', 'Boissons'] : ['']);
  // Choix proposés dans la fiche : [valeur enregistrée, libellé].
  K.CAT_CHOICES = [['Plat', 'Plat'], ['Entrée', 'Entrée ou apéro'], ['Salade', 'Salade'], ['Soupe', 'Soupe'], ['Dessert', 'Goûter ou dessert'], ['Petit-déjeuner', 'Petit-déjeuner'], ['Sauce', 'Sauce'], ['Boisson', 'Boisson']];
  K.catOf = (r) => { const m = K.MEALS.indexOf(K.mealOf(r)); return m === 0 ? 'Petit-déjeuner' : m === 1 ? 'Entrée' : m === 4 ? 'Dessert' : m === 3 ? 'Plat' : K.subOf(r).replace(/s$/, ''); };
  K.catLabel = (r) => K.CAT_CHOICES.find((c) => c[0] === K.catOf(r))[1];

  // ---------- Ingrédients ----------
  const UNITS = [
    [/^(kg|kilos?|kilogrammes?)$/i, 'g', 1000], [/^(g|gr|grammes?)$/i, 'g', 1], [/^(mg)$/i, 'g', 0.001],
    [/^(l|litres?)$/i, 'ml', 1000], [/^(dl)$/i, 'ml', 100], [/^(cl)$/i, 'ml', 10], [/^(ml)$/i, 'ml', 1],
    [/^(c\.? ?à ?s\.?|cas|cuill?(è|e)res? à soupe|cs)$/i, 'c. à s.', 1], [/^(c\.? ?à ?c\.?|cac|cuill?(è|e)res? à caf(é|e)|cc)$/i, 'c. à c.', 1],
    [/^(pincées?)$/i, 'pincée', 1], [/^(sachets?)$/i, 'sachet', 1], [/^(bo(î|i)tes?)$/i, 'boîte', 1], [/^(tranches?)$/i, 'tranche', 1],
    [/^(gousses?)$/i, 'gousse', 1], [/^(bottes?)$/i, 'botte', 1], [/^(pots?)$/i, 'pot', 1], [/^(paquets?)$/i, 'paquet', 1], [/^(brins?)$/i, 'brin', 1], [/^(filets?)$/i, 'filet', 1]
  ];
  K.unit = (u) => { const s = String(u || '').trim(); if (!s) return ['', 1]; for (const [re, base, f] of UNITS) if (re.test(s)) return [base, f]; return [s.toLowerCase(), 1]; };
  const num = (v) => {
    if (v == null || v === '') return null; if (typeof v === 'number') return v;
    const s = String(v).trim().replace(',', '.'); const fr = /^(\d+)\s*\/\s*(\d+)$/.exec(s); if (fr) return +fr[1] / +fr[2];
    const mix = /^(\d+)\s+(\d+)\/(\d+)$/.exec(s); if (mix) return +mix[1] + +mix[2] / +mix[3];
    const n = parseFloat(s); return isFinite(n) ? n : null;
  };
  K.num = num;
  // « 200 g de farine », « 2 oignons », « 1/2 c. à c. de sel », « sel » → { qty, unit, name }
  K.parseLine = (line) => {
    const s = String(line || '').trim().replace(/^[-•*]\s*/, ''); if (!s) return null;
    const m = /^(\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?(?:\s+\d+\/\d+)?)\s*(kg|g|gr|mg|l|dl|cl|ml|c\.? ?à ?s\.?|c\.? ?à ?c\.?|cas|cac|cs|cc|cuill?[èe]res? à (?:soupe|caf[ée])|pincées?|sachets?|bo[îi]tes?|tranches?|gousses?|bottes?|pots?|paquets?|brins?|filets?)?\.?\s+(?:(?:de|d’|d')\s*)?(.+)$/i.exec(s);
    if (!m) return { qty: null, unit: '', name: s };
    const [unit, mult] = m[2] ? K.unit(m[2]) : ['', 1]; const q = num(m[1]);
    return { qty: q != null ? Math.round(q * mult * 1000) / 1000 : null, unit, name: m[3].trim() };
  };
  K.fmtLine = (i) => { const q = K.display(i.qty, i.unit); return `${q ? q + ' ' : ''}${i.unit ? (/^[aeiouyhéèœ]/i.test(i.name) ? 'd’' : 'de ') : ''}${i.name}`; };
  K.fmtQty = (q) => { if (q == null) return ''; const r = Math.round(q * 100) / 100; const frac = { 0.25: '¼', 0.5: '½', 0.75: '¾' }; const ip = Math.floor(r), fp = Math.round((r - ip) * 100) / 100; if (frac[fp]) return (ip ? ip : '') + frac[fp]; return String(r).replace('.', ','); };
  // Clé de regroupement : nom sans accent ni pluriel simple.
  K.key = (name) => U.norm(name).split(' ').map((w) => w.length > 3 ? w.replace(/(s|x)$/, '') : w).join(' ');
  // Quantités affichées : 1 500 g → 1,5 kg ; 1 200 ml → 1,2 l.
  K.display = (qty, unit) => {
    if (qty == null) return '';
    const dec = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
    if (unit === 'g' && qty >= 1000) return `${dec(qty / 1000)} kg`;
    if (unit === 'ml' && qty >= 1000) return `${dec(qty / 1000)} l`;
    if (unit === 'g' || unit === 'ml') return `${Math.round(qty)} ${unit}`;
    const plural = qty > 1 && unit && !/^c\. à/.test(unit) && !/s$/.test(unit) ? 's' : '';
    return `${K.fmtQty(Math.round(qty * 4) / 4 || Math.round(qty * 100) / 100)}${unit ? ' ' + unit + plural : ''}`;
  };
  K.scale = (ing, factor) => Object.assign({}, ing, { qty: ing.qty != null ? ing.qty * factor : null });

  // ---------- Préférences ----------
  K.excluded = (kit, recipe) => {
    const ex = (kit.prefs.exclusions || []).map((x) => K.key(x)).filter(Boolean);
    return recipe.ingredients.map((i) => i.name).filter((n) => ex.some((e) => K.key(n).includes(e)));
  };

  // ---------- Menus ----------
  K.weekDays = (anyDate) => { const mon = U.startOfWeek(anyDate); return Array.from({ length: 7 }, (_, i) => U.addDays(mon, i)); };
  // Décale d'un jour (delta = +1 ou -1) tous les repas à partir de « from ». Les restes automatiques sont recalculés.
  // Renvoie le nombre de jours décalés, ou -1 si un décalage vers l'arrière écraserait un repas déjà prévu.
  K.shift = (kit, from, delta) => {
    const menus = kit.menus || (kit.menus = {});
    Object.keys(menus).forEach((d) => { Object.keys(menus[d]).forEach((sl) => { const v = menus[d][sl]; if (v && v.auto) delete menus[d][sl]; }); if (!Object.keys(menus[d]).length) delete menus[d]; });
    const days = Object.keys(menus).filter((d) => d >= from).sort();
    if (!days.length) return 0;
    if (delta < 0) { const before = QG.U.addDays(from, -1); if (menus[before] && Object.keys(menus[before]).length) return -1; }
    const moved = {}; days.forEach((d) => { moved[QG.U.addDays(d, delta)] = menus[d]; delete menus[d]; });
    Object.assign(menus, moved);
    Object.values(menus).forEach((m) => Object.values(m).forEach((v) => { if (v && v.fromDate && v.fromDate >= from) v.fromDate = QG.U.addDays(v.fromDate, delta); }));
    if (kit.skipAuto) { const sk = {}; Object.keys(kit.skipAuto).forEach((d) => { sk[d >= from ? QG.U.addDays(d, delta) : d] = kit.skipAuto[d]; }); kit.skipAuto = sk; }
    return days.length;
  };
  K.slot = (kit, date, slot) => ((kit.menus || {})[date] || {})[slot] || null;
  K.recipe = (kit, id) => kit.recipes.find((r) => r.id === id) || null;
  // Un repas « recette » peut avoir plusieurs plats (ex. brunch) : le 1er dans recipeId, les autres dans more[].
  K.dishes = (kit, s) => (!s || s.type !== 'recipe' ? [] : [{ recipeId: s.recipeId, servings: s.servings }].concat(s.more || []))
    .map((x, i) => Object.assign({ i, r: K.recipe(kit, x.recipeId) }, x)).filter((x) => x.r);
  // Libellé d'un repas prévu.
  K.slotLabel = (kit, s) => {
    if (!s) return '';
    if (s.type === 'free') return s.label || 'Repas libre';
    if (s.type === 'leftover') { const src = K.slot(kit, s.fromDate, s.fromSlot); const r = src && K.recipe(kit, src.recipeId); return 'Restes · ' + (r ? r.name : (src && src.label) || '?'); }
    const ds = K.dishes(kit, s); return ds.length ? ds.map((x) => x.r.name.replace(/ \(exemple\)$/, '')).join(' · ') : 'Recette supprimée';
  };

  // ---------- Liste de courses ----------
  // Regroupe les ingrédients des recettes de la semaine (les restes et repas libres n'ajoutent rien).
  K.shoppingAuto = (kit, weekStart) => {
    const map = new Map();
    K.weekDays(weekStart).forEach((d) => K.SLOTS.forEach(([slot]) => {
      K.dishes(kit, K.slot(kit, d, slot)).forEach(({ r, servings }) => {
      const f = (+servings || r.servings || 1) / (r.servings || 1);
      r.ingredients.forEach((ing) => {
        if (/^eau( du robinet)?$/.test(U.norm(ing.name))) return;   // l'eau du robinet ne s'achète pas
        const [unit, mult] = K.unit(ing.unit); const qty = ing.qty != null ? ing.qty * mult * f : null;
        const k = K.key(ing.name) + '|' + unit;
        const cur = map.get(k) || { key: k, name: ing.name, unit, qty: null, noQty: false, from: new Set() };
        if (qty != null) cur.qty = (cur.qty || 0) + qty; else cur.noQty = true;
        cur.from.add(r.name); map.set(k, cur);
      });
      });
    }));
    return [...map.values()].map((x) => Object.assign(x, { from: [...x.from] })).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  };
  K.shopState = (kit, weekStart) => { kit.shopping = kit.shopping || {}; return (kit.shopping[weekStart] = kit.shopping[weekStart] || { removed: [], checked: [], extra: [] }); };
  K.shoppingList = (kit, weekStart) => {
    const st = (kit.shopping || {})[weekStart] || { removed: [], checked: [], extra: [] };
    const auto = K.shoppingAuto(kit, weekStart);
    const items = auto.filter((x) => !st.removed.includes(x.key)).map((x) => Object.assign(x, { auto: true, checked: st.checked.includes(x.key) }))
      .concat(st.extra.map((x) => ({ key: 'x:' + x.id, id: x.id, name: x.name, qty: null, unit: '', label: x.qty || '', auto: false, from: [], checked: st.checked.includes('x:' + x.id) })));
    return { items, removed: auto.filter((x) => st.removed.includes(x.key)) };
  };

  // ---------- Rappels (décongélation, préparation la veille) ----------
  // Pour chaque repas des prochains jours dont la recette demande une anticipation, le jour où y penser.
  K.reminders = (kit, today, horizon = 3) => {
    const out = [];
    for (let i = 0; i <= horizon; i++) {
      const d = U.addDays(today, i);
      K.SLOTS.forEach(([slot, label]) => {
        K.dishes(kit, K.slot(kit, d, slot)).forEach(({ r }) => {
          if (!r.prepAhead || !r.prepAhead.text) return;
          const when = U.addDays(d, -(+r.prepAhead.daysBefore || 0));
          if (when === today) out.push({ text: r.prepAhead.text, recipe: r.name, date: d, slot, slotLabel: label });
        });
      });
    }
    return out;
  };
  // ---------- Restes automatiques : un dîner avec recette remplit le déjeuner du lendemain s'il est vide ----------
  // Le repas reste modifiable : une fois changé à la main, il n'est plus « auto ». Si le dîner disparaît, le reste auto aussi.
  K.autoLeftovers = (kit) => {
    if (!kit || kit.prefs.autoLeftovers === false) return;
    const menus = kit.menus || {};
    Object.keys(menus).forEach((d) => { const v = menus[d].dejeuner;
      if (v && v.type === 'leftover' && v.auto) { const src = K.slot(kit, v.fromDate, v.fromSlot); if (!src || src.type !== 'recipe') { delete menus[d].dejeuner; if (!Object.keys(menus[d]).length) delete menus[d]; } } });
    Object.keys(menus).forEach((d) => { const din = menus[d].diner; if (!din || din.type !== 'recipe') return;
      const next = U.addDays(d, 1); if (next < U.addDays(U.today(), -1)) return;
      const m = menus[next] || {}; if (m.dejeuner || (kit.skipAuto || {})[next]) return;
      (menus[next] = m).dejeuner = { type: 'leftover', fromDate: d, fromSlot: 'diner', auto: true }; });
  };

  // ---------- Suppression groupée et doublons ----------
  // Retire des recettes et les plats correspondants des menus (un repas sans plat restant est vidé).
  K.removeRecipes = (kit, ids) => {
    const del = new Set(ids);
    kit.recipes = kit.recipes.filter((r) => !del.has(r.id));
    Object.keys(kit.menus).forEach((d) => { Object.keys(kit.menus[d]).forEach((sl) => {
      const s = kit.menus[d][sl]; if (!s || s.type !== 'recipe') return;
      const keep = [{ recipeId: s.recipeId, servings: s.servings }].concat(s.more || []).filter((x) => !del.has(x.recipeId));
      if (!keep.length) delete kit.menus[d][sl];
      else Object.assign(s, { recipeId: keep[0].recipeId, servings: keep[0].servings, more: keep.slice(1) });
    }); if (!Object.keys(kit.menus[d]).length) delete kit.menus[d]; });
  };
  const nameKey = (n) => U.norm(String(n || '').replace(/\s*\((exemple|\d+|copie)\)\s*$/i, '')).replace(/[^a-z0-9]+/g, ' ').trim();
  const ingSig = (r) => r.ingredients.map((i) => K.key(i.name)).filter(Boolean).sort().join('|');
  const contentSig = (r) => ingSig(r) + '#' + U.norm(String(r.steps || '')).replace(/[^a-z0-9]+/g, '');
  // Groupes de recettes en double : même nom (aux majuscules/accents près), ou mêmes ingrédients (au moins 3).
  // identical = même nom ET même contenu → fusion proposée cochée ; sinon à vérifier, décochée.
  K.duplicateGroups = (kit) => {
    const rs = kit.recipes; const parent = rs.map((_, i) => i);
    const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    const join = (a, b) => { parent[find(a)] = find(b); };
    const by = (f) => { const m = new Map(); rs.forEach((r, i) => { const k = f(r); if (!k) return; if (m.has(k)) join(i, m.get(k)); else m.set(k, i); }); };
    by((r) => nameKey(r.name)); by((r) => (r.ingredients.length >= 3 ? ingSig(r) : ''));
    const groups = new Map(); rs.forEach((r, i) => { const g = find(i); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(r); });
    return [...groups.values()].filter((g) => g.length > 1).map((g) => {
      const score = (r) => r.ingredients.length * 3 + String(r.steps || '').length / 40 + r.notes.length * 2 + (r.favorite ? 5 : 0) + (r.prepAhead ? 2 : 0);
      const list = g.slice().sort((a, b) => score(b) - score(a));
      const identical = list.every((r) => nameKey(r.name) === nameKey(list[0].name) && contentSig(r) === contentSig(list[0]));
      return { keep: list[0], others: list.slice(1), identical };
    });
  };
  // Fusion : garde la recette la plus complète, y ajoute notes / favori / tags / « à anticiper » des autres, et
  // redirige les menus vers elle. Rien n'est perdu de ce qui différait dans les notes.
  K.mergeGroup = (kit, g) => {
    const k = g.keep; const ids = new Set(g.others.map((r) => r.id));
    g.others.forEach((r) => {
      r.notes.forEach((n) => { if (!k.notes.some((x) => x.text === n.text)) k.notes.push(n); });
      k.favorite = k.favorite || r.favorite;
      k.tags = Array.from(new Set(k.tags.concat(r.tags || [])));
      if (!k.prepAhead && r.prepAhead) k.prepAhead = r.prepAhead;
      if (!k.category && r.category) k.category = r.category;
      if (k.prepMin == null && r.prepMin != null) k.prepMin = r.prepMin;
      if (k.cookMin == null && r.cookMin != null) k.cookMin = r.cookMin;
    });
    k.demo = k.demo && g.others.every((r) => r.demo);
    Object.keys(kit.menus).forEach((d) => Object.values(kit.menus[d]).forEach((s) => {
      if (!s || s.type !== 'recipe') return;
      if (ids.has(s.recipeId)) s.recipeId = k.id;
      (s.more || []).forEach((x) => { if (ids.has(x.recipeId)) x.recipeId = k.id; });
      const seen = new Set([s.recipeId]); s.more = (s.more || []).filter((x) => !seen.has(x.recipeId) && seen.add(x.recipeId));
    }));
    kit.recipes = kit.recipes.filter((r) => !ids.has(r.id));
  };

  // Fusionne les recettes strictement identiques (même nom, même contenu). Renvoie le nombre de fiches retirées.
  K.mergeIdentical = (kit) => { let n = 0; K.duplicateGroups(kit).filter((g) => g.identical).forEach((g) => { n += g.others.length; K.mergeGroup(kit, g); }); return n; };
  // Une fois, depuis le compte principal : retire les doublons laissés par la reprise des données de la v3.25.1.
  K.cleanOnce = () => {
    const S = QG.store, Y = QG.sync, kit = S.state.kitchen; if (!Y || !Y.inFoyer() || Y.myRole() !== 'moi' || S.readOnly || kit.prefs.dedup) return;
    if (K.duplicateGroups(kit).some((g) => g.identical)) S.pushSnapshot('Avant fusion des recettes en double');
    const n = K.mergeIdentical(kit); kit.prefs.dedup = 1; S.commit(); if (n) QG.ui.toast(`${n} recette${n > 1 ? 's' : ''} en double fusionnée${n > 1 ? 's' : ''}`, 'success');
  };

  // ---------- Tâches de cuisine (programme du jour) ----------
  // Chaque repas « recette » crée une tâche « Cuisiner » le jour même, et une tâche d'anticipation le jour où y penser.
  // Liées au menu par kitchenRef : si le repas change ou disparaît, la tâche suit (sauf si elle est déjà faite).
  // Une tâche que tu as modifiée à la main (date, personne…) n'est pas écrasée tant que le repas ne change pas.
  K.desiredTasks = (state, today) => {
    const k = state.kitchen; const out = new Map(); if (!k || k.prefs.cookTasks === false) return out;
    const from = U.addDays(today, -1), to = U.addDays(today, 60);
    const clean = (n) => n.replace(/ \(exemple\)$/, '');
    Object.keys(k.menus || {}).filter((d) => d >= from && d <= to).forEach((d) => K.SLOTS.forEach(([sl, lab]) => {
      const s = K.slot(k, d, sl);
      K.dishes(k, s).forEach(({ r, servings, i }) => {
      const sfx = i ? '|' + r.id : '';
      const who = s.cook || k.prefs.cook || 'conjoint';
      const when = `${U.WEEKDAYS[U.weekday(d)]} ${sl === 'diner' ? 'soir' : 'midi'}`;
      const sig = [r.id, r.name, servings, who, r.prepMin, r.prepAhead ? r.prepAhead.text + r.prepAhead.daysBefore : ''].join('|');
      const pm = +r.prepMin || 0;
      out.set(`cook|${d}|${sl}${sfx}`, { sig, demo: !!s.demo, task: { title: `Cuisiner : ${clean(r.name)} (${sl === 'diner' ? 'soir' : 'midi'})`, plannedDate: d, ownerId: who,
        durationMin: pm || null, size: pm ? (pm > 45 ? 'grosse' : pm > 20 ? 'moyenne' : 'rapide') : 'moyenne', description: `Pour ${servings || r.servings} personnes.`, recipeId: r.id, recipeServings: servings || r.servings } });
      if (r.prepAhead && r.prepAhead.text) {
        const day = U.addDays(d, -(+r.prepAhead.daysBefore || 0));
        if (day >= from) out.set(`ahead|${d}|${sl}${sfx}`, { sig, demo: !!s.demo, task: { title: `${r.prepAhead.text} (pour ${when})`, plannedDate: day, dueDate: d, ownerId: who, size: 'rapide', priority: 'haute',
          description: `À anticiper pour : ${clean(r.name)}.`, recipeId: r.id } });
      }
      });
    }));
    return out;
  };
  K.syncTasks = (state, today = U.today()) => {
    const S = QG.store; const want = K.desiredTasks(state, today); const from = U.addDays(today, -1);
    let changed = false;
    // Une seule tâche par repas : deux appareils ont pu créer chacun la leur. On garde celle déjà faite, sinon toujours la même partout.
    const best = new Map(); state.tasks.forEach((t) => { if (!t.kitchenRef) return; const b = best.get(t.kitchenRef); const r = (x) => (x.status === 'terminee' ? '0' : '1') + x.id; if (!b || r(t) < r(b)) best.set(t.kitchenRef, t); });
    const n0 = state.tasks.length; state.tasks = state.tasks.filter((t) => !t.kitchenRef || best.get(t.kitchenRef) === t); if (state.tasks.length !== n0) changed = true;
    const mine = state.tasks.filter((t) => t.kitchenRef);
    mine.forEach((t) => {
      const w = want.get(t.kitchenRef);
      if (t.status === 'terminee') return;                       // déjà faite : on n'y touche plus
      const refDate = t.kitchenRef.split('|')[1];
      if (refDate < from) return;                                // passé : on laisse
      if (!w) { state.tasks = state.tasks.filter((x) => x.id !== t.id); changed = true; return; }
      if (t.kitchenSig !== w.sig) { Object.assign(t, w.task, { kitchenSig: w.sig }); changed = true; }
    });
    want.forEach((w, ref) => {
      if (state.tasks.some((t) => t.kitchenRef === ref)) return;
      state.tasks.push(Object.assign(S.normTask(Object.assign({ domainId: 'cuisine', inbox: false }, w.task)), { id: 'k-' + ref.replace(/[^\w-]/g, '-'), kitchenRef: ref, kitchenSig: w.sig, demo: w.demo, createdAt: new Date().toISOString() }));
      changed = true;
    });
    return changed;
  };

  QG.kitchen = K;
})(window.QG);
