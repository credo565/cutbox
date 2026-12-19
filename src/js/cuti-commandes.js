// Bus d'exécution de Cuti : 3 moyens au lieu d'une liste fermée.
//   1. ACTION : appelle n'importe quelle action enregistrée dans ACTIONS
//      (actions.js) par son id — 60+ actions couvrant tout Cutbox.
//   2. MUTER : écrit directement une valeur à un chemin dans projet
//      (ex. "pistes[0].clips[1].vitesse" ← 2.0) avec pousser() pour l'historique.
//   3. JS : évalue un petit script dans un sandbox limité (timeout 3 s)
//      avec accès à une API Cutbox restreinte mais complète.
// Chacun respecte le toggle "cuti_action" avant modification.

import { projet } from './projet.js';
import { emit } from './events.js';
import { pousser } from './historique.js';
import { getReglage } from './reglages.js';
import { ACTIONS, executer as executerAction } from './actions.js';

function autorise() { return getReglage('cuti_action', false); }

// ---------- MUTATION PAR CHEMIN ----------
// Accepte "medias[2].nom", "pistes[0].clips[1].vitesse", "duree_ms", etc.
function parseChemin(chemin) {
  // Découpe en segments : ["pistes", 0, "clips", 1, "vitesse"]
  const segments = [];
  let courant = '';
  let i = 0;
  while (i < chemin.length) {
    const c = chemin[i];
    if (c === '.') { if (courant) segments.push(courant); courant = ''; i++; }
    else if (c === '[') {
      if (courant) segments.push(courant); courant = '';
      const fin = chemin.indexOf(']', i);
      if (fin < 0) throw new Error('[ sans ]');
      segments.push(Number(chemin.slice(i + 1, fin)));
      i = fin + 1;
    } else { courant += c; i++; }
  }
  if (courant) segments.push(courant);
  return segments;
}

function naviguer(obj, segments) {
  let courant = obj;
  for (const s of segments) {
    if (courant == null) return undefined;
    courant = courant[s];
  }
  return courant;
}

export function lireChemin(chemin) {
  return naviguer(projet, parseChemin(chemin));
}

export function muter(chemin, valeur) {
  const segs = parseChemin(chemin);
  if (!segs.length) throw new Error('chemin vide');
  const dernier = segs.pop();
  const parent = naviguer(projet, segs);
  if (parent == null) throw new Error(`chemin invalide : ${chemin}`);
  pousser({ type: 'cuti:muter', chemin });
  parent[dernier] = valeur;
  emit('timeline:change', projet.pistes);
  emit('medias:change', projet.medias);
  return { ok: true };
}

// ---------- API SANDBOX JS ----------
// Objet exposé à l'eval. On met tout ce dont Cuti peut avoir besoin.
async function apiSandbox() {
  const timeline = await import('./timeline.js');
  const effets = await import('./effets.js');
  const sousTitres = await import('./sous-titres.js');
  const ratio = await import('./ratio.js');
  const serie = await import('./serie-pubs.js');
  const scenes = await import('./scenes.js');
  const transcrire = await import('./transcrire.js');
  const nettoyage = await import('./nettoyage-audio.js');
  const aimant = await import('./aimant-audio.js');
  const traduction = await import('./traduction.js');
  const rv = await import('./recherche-visuelle.js');
  return {
    projet,
    emit,
    pousser,
    // Timeline
    timeline,
    getTeteMs: timeline.getTeteMs,
    setTeteMs: timeline.setTeteMs,
    getSelection: timeline.getSelection,
    getPxParSeconde: timeline.getPxParSeconde,
    diviserAuPlayhead: timeline.diviserAuPlayhead,
    toutAligner: timeline.toutAligner,
    supprimerAvecRipple: timeline.supprimerAvecRipple,
    imageFigeeIci: timeline.imageFigeeIci,
    supprimerAvantTete: timeline.supprimerAvantTete,
    supprimerApresTete: timeline.supprimerApresTete,
    posePointEntree: timeline.posePointEntree,
    posePointSortie: timeline.posePointSortie,
    // Effets
    appliquerFiltre: effets.appliquerFiltre,
    basculerEffet: effets.basculerEffet,
    appliquerTransition: effets.appliquerTransition,
    appliquerTransitionATout: effets.appliquerTransitionATout,
    FILTRES: effets.FILTRES,
    EFFETS: effets.EFFETS,
    TRANSITIONS: effets.TRANSITIONS,
    // Sous-titres
    ajouterTexteIci: sousTitres.ajouterTexteIci,
    importerSRT: sousTitres.importerSRT,
    exporterSRT: sousTitres.exporterSRT,
    // Autres
    appliquerRatio: ratio.appliquerRatio,
    RATIOS: ratio.RATIOS,
    genererSerie: serie.genererSerie,
    detecterScenes: scenes.detecterScenes,
    transcrireSelection: transcrire.transcrireSelection,
    nettoyerClipAudio: nettoyage.nettoyerClipAudio,
    aimanterAutomatique: aimant.aimanterAutomatique,
    cadrerPour916: aimant.cadrerPour916,
    traduirePisteTextes: traduction.traduirePisteTextes,
    chercherDansMedias: rv.chercherDansMedias,
    // Helpers
    log: (...args) => console.log('[cuti:js]', ...args),
  };
}

export async function evaluerJS(code) {
  const api = await apiSandbox();
  // Promesse avec timeout pour éviter les boucles infinies
  return await Promise.race([
    new Promise((resolve, reject) => {
      try {
        // On met tous les helpers en variables locales accessibles directement
        const noms = Object.keys(api);
        const valeurs = Object.values(api);
        // eslint-disable-next-line no-new-func
        const fn = new Function(...noms, `"use strict"; return (async () => { ${code} })();`);
        Promise.resolve(fn(...valeurs)).then(resolve).catch(reject);
      } catch (e) { reject(e); }
    }),
    new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout 3 s')), 3000)),
  ]);
}

// ---------- EXÉCUTION D'UN LOT DE COMMANDES ----------
export async function executer(commandes) {
  if (!Array.isArray(commandes)) commandes = [commandes];
  const resultats = [];
  for (const c of commandes) {
    try {
      if (!autorise() && c.type !== 'lire') {
        resultats.push({ type: c.type, ignore: true, raison: 'pouvoir "Action" non activé' });
        continue;
      }
      let r;
      if (c.type === 'action') {
        if (!ACTIONS[c.id]) throw new Error(`action inconnue : ${c.id}`);
        // On garde args pour le futur, actions.executer() ne les prend pas pour l'instant
        await executerAction(c.id);
        r = { ok: true };
      } else if (c.type === 'muter') {
        r = muter(c.chemin, c.valeur);
      } else if (c.type === 'js') {
        const sortie = await evaluerJS(c.code);
        r = { ok: true, sortie: sortie === undefined ? null : sortie };
      } else if (c.type === 'lire') {
        r = { ok: true, valeur: lireChemin(c.chemin) };
      } else {
        throw new Error(`type inconnu : ${c.type}`);
      }
      resultats.push({ type: c.type, id: c.id, ...r });
    } catch (e) {
      resultats.push({ type: c.type, id: c.id, erreur: e.message });
    }
  }
  return resultats;
}

// ---------- DOC POUR LE PROMPT ----------
export function documentationPourCuti() {
  const actionsList = Object.entries(ACTIONS).map(([id, a]) => `  ${id} — ${a.nom}`).join('\n');
  return `
### 3 TYPES DE COMMANDES

1. **action** — appelle une action enregistrée par son id
   { "type": "action", "id": "diviser" }
   { "type": "action", "id": "appliquer-filtre" }

Actions disponibles (${Object.keys(ACTIONS).length}) :
${actionsList}

2. **muter** — change une valeur dans le projet directement
   { "type": "muter", "chemin": "pistes[0].clips[1].vitesse", "valeur": 2.0 }
   { "type": "muter", "chemin": "ratio", "valeur": "9:16" }
   { "type": "muter", "chemin": "pistes[0].clips[0].filtre", "valeur": "chaud" }

Chemins fréquents :
- nom, ratio, resolution, fps, duree_ms
- medias[i].{nom, description, duree_ms}
- pistes[i].{nom, muet, verrou, solo, cache}
- pistes[i].clips[j].{debut_ms, duree_ms, offset_ms, vitesse, sens_inverse, volume, filtre, effets, texte, style, recadrage, transform, ajustement, transition_sortie}
- marqueurs[i].{ms, nom}

3. **javascript** — pour tout ce que les deux autres ne couvrent pas
   { "type": "js", "code": "const p = projet.pistes.find(x => x.type === 'video'); p.clips.forEach(c => c.filtre = 'chaud');" }

API disponible dans le JS (déjà en portée) :
   projet, emit, pousser, timeline (module),
   getTeteMs(), setTeteMs(ms), getSelection(), getPxParSeconde(),
   diviserAuPlayhead(), toutAligner(), supprimerAvecRipple(),
   imageFigeeIci(), supprimerAvantTete(), supprimerApresTete(),
   posePointEntree(), posePointSortie(),
   appliquerFiltre(id), basculerEffet(id), appliquerTransition(id), appliquerTransitionATout(id),
   FILTRES, EFFETS, TRANSITIONS (catalogues),
   ajouterTexteIci(ms, texte, duree), importerSRT(txt), exporterSRT(),
   appliquerRatio(nom), RATIOS, genererSerie(ratios),
   detecterScenes(), transcrireSelection(clip),
   nettoyerClipAudio(), aimanterAutomatique(), cadrerPour916(),
   traduirePisteTextes(src, dst), chercherDansMedias(q),
   log(...)

Le code JS s'exécute dans un sandbox avec timeout 3 s. Peut être async (await ok).

### LIRE SANS MODIFIER
{ "type": "lire", "chemin": "pistes[0].clips.length" }

### EXEMPLE DE RÉPONSE
\`\`\`cuti-commandes
[
  { "type": "action", "id": "diviser" },
  { "type": "muter", "chemin": "pistes[0].clips[0].vitesse", "valeur": 1.5 },
  { "type": "js", "code": "const sel = getSelection(); if (sel) sel.clip.filtre = 'eclat';" }
]
\`\`\`
`;
}
