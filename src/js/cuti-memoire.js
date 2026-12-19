// Cuti observe tout ce qui se passe dans Cutbox en temps réel.
// - Journal court (ring buffer ~150 événements récents) : ce qui vient d'arriver.
// - Habitudes (localStorage) : ce que Crédo fait souvent (filtres, polices,
//   styles de texte, effets, ratios, nombre d'imports, coupes par minute…).
// Les deux sont injectés dans le contexte Cuti pour qu'elle "sache" sans
// qu'on lui raconte.

import { on } from './events.js';

const TAILLE_JOURNAL = 150;
const CLE_HABITUDES = 'cutbox.cuti.habitudes';

const journal = []; // { t: ms, evt: string, info: string }
let habitudes = chargerHabitudes();
let derniereSauvegarde = 0;

function chargerHabitudes() {
  try {
    const brut = localStorage.getItem(CLE_HABITUDES);
    if (!brut) return habitudesVides();
    const h = JSON.parse(brut);
    return { ...habitudesVides(), ...h };
  } catch { return habitudesVides(); }
}

function habitudesVides() {
  return {
    debut: Date.now(),
    nb_actions: 0,
    nb_coupes: 0,
    nb_imports: 0,
    nb_exports: 0,
    nb_undo: 0,
    filtres: {},        // { 'chaud': 12, 'froid': 3 }
    effets: {},
    transitions: {},
    polices: {},
    styles_texte: {},
    ratios: {},         // { '9:16': 20, '16:9': 2 }
    actions_top: {},    // { 'id-action': n }
    panneaux_vus: {},   // { 'medias': 44, 'audio': 12 }
    dernieres_recherches: [], // 10 dernières requêtes bibliothèque
  };
}

function sauverHabitudes(force = false) {
  const now = Date.now();
  if (!force && now - derniereSauvegarde < 3000) return;
  derniereSauvegarde = now;
  try { localStorage.setItem(CLE_HABITUDES, JSON.stringify(habitudes)); } catch {}
}

function noter(evt, info = '') {
  journal.push({ t: Date.now(), evt, info });
  if (journal.length > TAILLE_JOURNAL) journal.shift();
}

function incr(cat, cle, n = 1) {
  if (!cle) return;
  habitudes[cat][cle] = (habitudes[cat][cle] || 0) + n;
}

// === Abonnements au bus ===

export function initCutiMemoire() {
  on('projet:ouvert', (p) => {
    noter('projet', `ouvert "${p?.nom || 'sans titre'}" ratio=${p?.ratio}`);
    incr('ratios', p?.ratio);
  });

  on('medias:change', (medias) => {
    if (!Array.isArray(medias)) return;
    const nouveaux = medias.length - (habitudes.derniers_medias || 0);
    if (nouveaux > 0) {
      habitudes.nb_imports += nouveaux;
      noter('import', `+${nouveaux} média(s) (total ${medias.length})`);
    }
    habitudes.derniers_medias = medias.length;
  });

  on('timeline:change', () => {
    noter('timeline', 'pistes modifiées');
    habitudes.nb_actions++;
  });

  on('clip:selection', (sel) => {
    const nom = sel?.clip?.id || '';
    noter('selection', `clip ${nom}`);
  });

  on('lecteur:etat', (etat) => {
    noter('lecteur', etat);
  });

  on('marqueurs:change', () => noter('marqueurs', 'maj'));
  on('sequences:change', () => noter('séquences', 'maj'));
  on('duree:change', (ms) => noter('durée', `${Math.round((ms || 0) / 1000)}s`));

  on('autosave:done', () => noter('sauvegarde', 'auto'));

  on('favoris:change', (liste) => {
    noter('favoris', `${liste?.length || 0} élément(s)`);
  });

  // Événements fins
  on('filtre:applique', (nom) => { incr('filtres', nom); noter('filtre', nom); });
  on('effet:applique', (nom) => { incr('effets', nom); noter('effet', nom); });
  on('transition:applique', (nom) => { incr('transitions', nom); noter('transition', nom); });
  on('police:choisie', (nom) => { incr('polices', nom); noter('police', nom); });
  on('style-texte:choisi', (nom) => { incr('styles_texte', nom); noter('style-texte', nom); });
  on('ratio:change', (r) => {
    const nom = typeof r === 'string' ? r : (r?.nom || 'ratio');
    incr('ratios', nom); noter('ratio', nom);
  });

  // Actions globales
  on('action:executee', (id) => { incr('actions_top', id); habitudes.nb_actions++; });
  on('panneau:vu', (nom) => incr('panneaux_vus', nom));
  on('export:lance', () => { habitudes.nb_exports++; noter('export', 'lancé'); });
  on('undo', () => { habitudes.nb_undo++; noter('undo', ''); });
  on('coupe', () => { habitudes.nb_coupes++; noter('coupe', ''); });
  on('biblio:recherche', (q) => {
    if (!q) return;
    habitudes.dernieres_recherches = [q, ...(habitudes.dernieres_recherches || []).filter(x => x !== q)].slice(0, 10);
    noter('biblio', `"${q}"`);
  });

  // Sauver toutes les ~3s si quelque chose a changé
  setInterval(() => sauverHabitudes(), 5000);
  window.addEventListener('beforeunload', () => sauverHabitudes(true));
}

// === Pour Cuti : résumé compact à injecter dans le prompt ===

function top(obj, n = 5) {
  return Object.entries(obj || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k, v]) => `${k}(${v})`)
    .join(', ');
}

function fmtDepuis(t) {
  const sec = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m}min`;
  return `${Math.floor(m / 60)}h`;
}

export function resumerObservation(nbEvts = 30) {
  const derniers = journal.slice(-nbEvts).map(e => `-${fmtDepuis(e.t)} ${e.evt}${e.info ? `: ${e.info}` : ''}`);
  const anciennete = Math.round((Date.now() - (habitudes.debut || Date.now())) / 60000);
  const lignes = [
    `=== Journal récent (${derniers.length} événements) ===`,
    ...derniers,
    '',
    `=== Habitudes (${anciennete}min d'utilisation cumulée) ===`,
    `Actions: ${habitudes.nb_actions} · Coupes: ${habitudes.nb_coupes} · Imports: ${habitudes.nb_imports} · Exports: ${habitudes.nb_exports} · Undo: ${habitudes.nb_undo}`,
  ];
  const t1 = top(habitudes.filtres); if (t1) lignes.push(`Filtres préférés: ${t1}`);
  const t2 = top(habitudes.effets); if (t2) lignes.push(`Effets préférés: ${t2}`);
  const t3 = top(habitudes.transitions); if (t3) lignes.push(`Transitions: ${t3}`);
  const t4 = top(habitudes.polices); if (t4) lignes.push(`Polices: ${t4}`);
  const t5 = top(habitudes.styles_texte); if (t5) lignes.push(`Styles texte: ${t5}`);
  const t6 = top(habitudes.ratios); if (t6) lignes.push(`Ratios: ${t6}`);
  const t7 = top(habitudes.actions_top, 8); if (t7) lignes.push(`Actions fréquentes: ${t7}`);
  const t8 = top(habitudes.panneaux_vus, 5); if (t8) lignes.push(`Panneaux: ${t8}`);
  if (habitudes.dernieres_recherches?.length) {
    lignes.push(`Dernières recherches: "${habitudes.dernieres_recherches.slice(0, 5).join('", "')}"`);
  }
  return lignes.join('\n');
}

export function resetHabitudes() {
  habitudes = habitudesVides();
  sauverHabitudes(true);
  journal.length = 0;
}

export function getJournal() { return [...journal]; }
export function getHabitudes() { return { ...habitudes }; }
