/**
 * Mon QG — lecture privée du budget familial (Google Apps Script).
 * À coller dans ton Google Sheets : Extensions › Apps Script. Rien à modifier dans ce code.
 *
 * 1. Lance une fois la fonction « installer » (bouton ▶ Exécuter) et accepte l'autorisation.
 *    Elle crée l'onglet « Mon QG » et une clé secrète.
 * 2. Dans l'onglet « Mon QG », colonne B : tape « = » puis clique sur la cellule de ton budget qui contient le chiffre.
 * 3. Déployer › Nouveau déploiement › Application Web : « Exécuter en tant que : moi », « Accès : tout le monde ».
 * 4. Copie l'adresse qui finit par /exec et la clé (cellule B2) dans Mon QG › Finances.
 *
 * Ce script ne renvoie QUE les cases de l'onglet « Mon QG », et seulement si la bonne clé est donnée.
 * Le reste du fichier n'est jamais envoyé. Pour couper l'accès : Déployer › Gérer les déploiements › Archiver.
 */
var ONGLET = 'Mon QG';
var LIGNES = [
  ['Reste disponible', 'available'],
  ['Épargne', 'savings'],
  ['Budget courses du mois', 'groceriesBudget'],
  ['Courses déjà dépensées', 'groceriesSpent']
];
var DEBUT_FACTURES = 10; // ligne où commence la liste des factures (libellé | montant | date)

function installer() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(ONGLET) || ss.insertSheet(ONGLET);
  var props = PropertiesService.getScriptProperties();
  var cle = props.getProperty('CLE') || Utilities.getUuid().replace(/-/g, '');
  props.setProperty('CLE', cle);
  sh.getRange('A1:C1').setValues([['Mon QG lit uniquement cet onglet', '', '']]).setFontWeight('bold');
  sh.getRange('A2:B2').setValues([['Clé pour Mon QG (à copier)', cle]]);
  LIGNES.forEach(function (l, i) {
    var r = sh.getRange(4 + i, 1); r.setValue(l[0]);
    if (!sh.getRange(4 + i, 2).getFormula() && sh.getRange(4 + i, 2).getValue() === '') sh.getRange(4 + i, 2).setNote('Tape = puis clique sur la cellule de ton budget');
  });
  sh.getRange(DEBUT_FACTURES - 1, 1, 1, 3).setValues([['Factures à venir : libellé', 'Montant', 'Date']]).setFontWeight('bold');
  sh.autoResizeColumn(1);
  return cle;
}

function doGet(e) {
  var cle = PropertiesService.getScriptProperties().getProperty('CLE');
  if (!cle || !e || !e.parameter || e.parameter.k !== cle) return json({ erreur: 'Clé incorrecte' });
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ONGLET);
  if (!sh) return json({ erreur: 'Onglet « Mon QG » introuvable : relance « installer ».' });
  var out = { version: 1, lu: new Date().toISOString(), factures: [] };
  LIGNES.forEach(function (l, i) { var v = sh.getRange(4 + i, 2).getValue(); out[l[1]] = typeof v === 'number' ? v : (v === '' ? null : Number(String(v).replace(/\s|€/g, '').replace(',', '.')) || null); });
  var n = Math.max(0, sh.getLastRow() - DEBUT_FACTURES + 1);
  if (n) sh.getRange(DEBUT_FACTURES, 1, n, 3).getValues().forEach(function (r) {
    if (!r[0]) return;
    var d = r[2] instanceof Date ? Utilities.formatDate(r[2], 'Europe/Paris', 'yyyy-MM-dd') : '';
    out.factures.push({ libelle: String(r[0]), montant: typeof r[1] === 'number' ? r[1] : Number(String(r[1]).replace(/\s|€/g, '').replace(',', '.')) || 0, date: d });
  });
  return json(out);
}

function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
