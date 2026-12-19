// État central du projet Cutbox (en mémoire).
// La sérialisation vers .cutbox (JSON) est faite dans projet-io.js (étape 9).

import { emit } from './events.js';

function uid(prefixe) {
  return `${prefixe}${Math.random().toString(36).slice(2, 10)}`;
}

export const projet = {
  version: '0.1',
  nom: 'Sans titre',
  duree_ms: 0,
  ratio: '9:16',
  resolution: { l: 1080, h: 1920 },
  fps: 30,
  medias: [],
  marqueurs: [], // [{ id, ms, nom? }]
  pistes: [
    // Ordre d'affichage (haut → bas) : textes/sous-titres/effets, puis vidéo, puis audio.
    { id: 't1', type: 'texte', nom: 'Sous-titres', verrou: false, muet: false, solo: false, cache: false, clips: [] },
    { id: 'v1', type: 'video', nom: 'Vidéo 1', verrou: false, muet: false, solo: false, cache: false, clips: [] },
    { id: 'a1', type: 'audio', nom: 'Audio 1', verrou: false, muet: false, solo: false, clips: [] },
  ],
  sequences: [], // rempli au démarrage, voir initSequences()
  sequence_active_id: null,
};

function pistesDefaut() {
  return [
    { id: `t${Math.random().toString(36).slice(2, 8)}`, type: 'texte', nom: 'Sous-titres', verrou: false, muet: false, solo: false, cache: false, clips: [] },
    { id: `v${Math.random().toString(36).slice(2, 8)}`, type: 'video', nom: 'Vidéo 1', verrou: false, muet: false, solo: false, cache: false, clips: [] },
    { id: `a${Math.random().toString(36).slice(2, 8)}`, type: 'audio', nom: 'Audio 1', verrou: false, muet: false, solo: false, clips: [] },
  ];
}

export function initSequences() {
  if (projet.sequences.length) return;
  const seq1 = {
    id: uid('seq'),
    nom: 'Séquence 1',
    pistes: projet.pistes,
    marqueurs: projet.marqueurs,
    duree_ms: projet.duree_ms,
  };
  projet.sequences.push(seq1);
  projet.sequence_active_id = seq1.id;
}

export function getSequenceActive() {
  return projet.sequences.find((s) => s.id === projet.sequence_active_id) || projet.sequences[0];
}

export function creerSequence(nom) {
  const n = nom || `Séquence ${projet.sequences.length + 1}`;
  const seq = {
    id: uid('seq'),
    nom: n,
    pistes: pistesDefaut(),
    marqueurs: [],
    duree_ms: 0,
  };
  projet.sequences.push(seq);
  activerSequence(seq.id);
  emit('sequences:change', projet.sequences);
  return seq;
}

export function activerSequence(id) {
  // Sauver l'état courant dans la séquence active
  const actuelle = getSequenceActive();
  if (actuelle) {
    actuelle.pistes = projet.pistes;
    actuelle.marqueurs = projet.marqueurs;
    actuelle.duree_ms = projet.duree_ms;
  }
  const cible = projet.sequences.find((s) => s.id === id);
  if (!cible) return;
  projet.sequence_active_id = id;
  projet.pistes = cible.pistes;
  projet.marqueurs = cible.marqueurs;
  projet.duree_ms = cible.duree_ms;
  emit('timeline:change', projet.pistes);
  emit('marqueurs:change', projet.marqueurs);
  emit('duree:change', projet.duree_ms);
  emit('sequences:change', projet.sequences);
}

export function renommerSequence(id, nom) {
  const s = projet.sequences.find((x) => x.id === id);
  if (s) { s.nom = nom; emit('sequences:change', projet.sequences); }
}

export function supprimerSequence(id) {
  if (projet.sequences.length <= 1) return;
  const i = projet.sequences.findIndex((s) => s.id === id);
  if (i < 0) return;
  projet.sequences.splice(i, 1);
  if (projet.sequence_active_id === id) {
    activerSequence(projet.sequences[Math.max(0, i - 1)].id);
  }
  emit('sequences:change', projet.sequences);
}

// Style par défaut pour les textes / sous-titres.
export const STYLE_TEXTE_DEFAUT = {
  police: 'Inter, system-ui, sans-serif',
  taille: 48,              // px, rapporté à la résolution
  gras: true,
  italique: false,
  couleur: '#FFFFFF',
  fond: 'rgba(0,0,0,0.55)',
  align: 'center',         // left/center/right
  position: 'bas',         // haut / centre / bas
  marge: 8,                // % depuis le bord
};

// Ordre haut → bas des types dans la timeline
const ORDRE_TYPES = ['effet', 'texte', 'video', 'audio'];

function rangPourType(type) { return ORDRE_TYPES.indexOf(type); }

export function trierPistes() {
  projet.pistes.sort((a, b) => {
    const da = rangPourType(a.type);
    const db = rangPourType(b.type);
    if (da !== db) return da - db;
    return 0;
  });
}

export function ajouterPiste(type) {
  const existantes = projet.pistes.filter((p) => p.type === type).length + 1;
  const nom = type === 'video' ? `Vidéo ${existantes}`
    : type === 'audio' ? `Audio ${existantes}`
    : type === 'effet' ? `Effet ${existantes}`
    : `Texte ${existantes}`;
  const piste = {
    id: `${type[0]}${Date.now().toString(36)}`,
    type,
    nom,
    verrou: false,
    muet: false,
    solo: false,
    cache: false,
    clips: [],
  };
  projet.pistes.push(piste);
  trierPistes();
  emit('timeline:change', projet.pistes);
  return piste;
}

// Vrai = une piste est en solo quelque part → cette piste doit être entendue seulement si solo === true
export function soloActifSurType(type) {
  return projet.pistes.some((p) => p.type === type && p.solo);
}

export function ajouterMarqueur(ms, nom) {
  const m = { id: uid('mk'), ms: Math.max(0, Math.round(ms)), nom: nom ?? '' };
  projet.marqueurs.push(m);
  projet.marqueurs.sort((a, b) => a.ms - b.ms);
  emit('marqueurs:change', projet.marqueurs);
  return m;
}

export function supprimerMarqueurs() {
  projet.marqueurs = [];
  emit('marqueurs:change', projet.marqueurs);
}

export function ajouterMedia(media) {
  const existe = projet.medias.find((m) => m.chemin === media.chemin);
  if (existe) return existe;
  const complet = { id: uid('m'), ...media };
  projet.medias.push(complet);
  emit('medias:change', projet.medias);
  return complet;
}

export function supprimerMedia(id) {
  const usage = projet.pistes.some((p) => p.clips.some((c) => c.media === id));
  if (usage) return { ok: false, raison: 'Ce média est utilisé par un clip.' };
  projet.medias = projet.medias.filter((m) => m.id !== id);
  emit('medias:change', projet.medias);
  return { ok: true };
}

export function trouverMedia(id) {
  return projet.medias.find((m) => m.id === id);
}

export function ajouterClip(pisteId, clipPartiel) {
  const piste = projet.pistes.find((p) => p.id === pisteId);
  if (!piste) throw new Error(`Piste introuvable : ${pisteId}`);
  const estTexte = piste.type === 'texte';
  const estEffet = piste.type === 'effet';
  const clip = estEffet
    ? {
        id: uid('c'),
        effet_id: 'flou',
        ...clipPartiel,
      }
    : estTexte
    ? {
        id: uid('c'),
        texte: '',
        style: { ...STYLE_TEXTE_DEFAUT },
        ...clipPartiel,
      }
    : {
        id: uid('c'),
        vitesse: 1.0,
        sens_inverse: false,
        fige: false,
        volume: 1.0,
        offset_ms: 0,
        transform: { x: 0, y: 0, echelle: 1.0, rotation: 0 },
        cadrage: { mode: 'contain' },
        recadrage: { x: 0, y: 0, l: 1, h: 1 }, // proportions 0..1 (gauche, haut, largeur, hauteur)
        filtre: 'aucun',               // id depuis FILTRES
        effets: [],                    // ids depuis EFFETS
        transition_sortie: null,       // { type, duree_ms }
        images_cles: [],
        ...clipPartiel,
      };
  piste.clips.push(clip);
  piste.clips.sort((a, b) => a.debut_ms - b.debut_ms);
  recalculerDuree();
  emit('timeline:change', projet.pistes);
  return clip;
}

export function trouverClip(clipId) {
  for (const p of projet.pistes) {
    const c = p.clips.find((c) => c.id === clipId);
    if (c) return { clip: c, piste: p };
  }
  return null;
}

export function ajouterImageCle(clipId, prop, t_ms, valeur) {
  const sel = trouverClip(clipId);
  if (!sel) return null;
  const k = { prop, t_ms: Math.max(0, Math.round(t_ms)), valeur };
  sel.clip.images_cles.push(k);
  sel.clip.images_cles.sort((a, b) => a.t_ms - b.t_ms);
  emit('timeline:change', projet.pistes);
  return k;
}

export function supprimerImagesCles(clipId, prop) {
  const sel = trouverClip(clipId);
  if (!sel) return;
  sel.clip.images_cles = prop
    ? sel.clip.images_cles.filter((k) => k.prop !== prop)
    : [];
  emit('timeline:change', projet.pistes);
}

export function supprimerClip(clipId) {
  for (const p of projet.pistes) {
    const i = p.clips.findIndex((c) => c.id === clipId);
    if (i >= 0) {
      p.clips.splice(i, 1);
      recalculerDuree();
      emit('timeline:change', projet.pistes);
      return true;
    }
  }
  return false;
}

export function recalculerDuree() {
  let max = 0;
  for (const p of projet.pistes) {
    for (const c of p.clips) {
      const fin = c.debut_ms + c.duree_ms;
      if (fin > max) max = fin;
    }
  }
  projet.duree_ms = max;
  emit('duree:change', max);
}
