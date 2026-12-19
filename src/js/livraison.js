// §14.1 — Livraison projet décomposé.
//
// Un dossier de livraison contient :
//   livraison.json        — le plan de montage (format ouvert)
//   medias/               — tous les fichiers (vidéos, audios, images)
//
// Cutbox lit livraison.json, importe chaque média, crée les pistes
// manquantes, et pose chaque clip sur sa piste. RIEN n'est aplati :
// chaque élément reste modifiable comme si Crédo l'avait monté lui-même.
//
// Format v1 :
// {
//   "format": "cutbox-livraison-v1",
//   "nom": "Pub Nike V1",
//   "ratio": "9:16",
//   "resolution": {"l":1080,"h":1920},
//   "fps": 30,
//   "regles_utilisateur": "Coupes toutes les 2-3s, pauses 400ms...",
//   "medias": [
//     {"id":"m1","fichier":"medias/rush1.mp4"},
//     {"id":"m2","fichier":"medias/voix.mp3"}
//   ],
//   "pistes": [
//     {"type":"video","nom":"Vidéo","clips":[
//       {"media":"m1","debut_ms":0,"in_ms":500,"out_ms":3200,"filtre":"chaud"}
//     ]},
//     {"type":"audio","nom":"Voix off","clips":[
//       {"media":"m2","debut_ms":0,"duree_ms":15000,"volume":1.2}
//     ]},
//     {"type":"texte","nom":"Sous-titres","clips":[
//       {"debut_ms":500,"duree_ms":2000,"texte":"Fais comme toi."}
//     ]}
//   ],
//   "marqueurs":[{"ms":3200,"nom":"Coupe"}]
// }

import { open } from '@tauri-apps/plugin-dialog';
import { readTextFile } from '@tauri-apps/plugin-fs';
import { convertFileSrc } from '@tauri-apps/api/core';
import { projet, ajouterMedia, ajouterClip, ajouterPiste, ajouterMarqueur, trierPistes } from './projet.js';
import { emit } from './events.js';
import { pousser } from './historique.js';

function joindre(dossier, sousChemin) {
  const d = dossier.replace(/[\\/]+$/, '');
  const s = sousChemin.replace(/^[\\/]+/, '').replace(/\\/g, '/');
  return `${d}${d.includes('\\') ? '\\' : '/'}${s.replace(/\//g, d.includes('\\') ? '\\' : '/')}`;
}

async function lireMetaMedia(src, type) {
  if (type === 'image') return { duree_ms: 5000 };
  return await new Promise((resolve) => {
    const el = type === 'video' ? document.createElement('video') : document.createElement('audio');
    el.preload = 'metadata';
    el.src = src;
    el.addEventListener('loadedmetadata', () => {
      const info = { duree_ms: Math.round((el.duration || 0) * 1000) };
      if (type === 'video') { info.largeur = el.videoWidth; info.hauteur = el.videoHeight; }
      resolve(info);
    }, { once: true });
    el.addEventListener('error', () => resolve({ duree_ms: 5000 }), { once: true });
    setTimeout(() => resolve({ duree_ms: 5000 }), 5000);
  });
}

function typeDepuisFichier(nom) {
  const ext = nom.toLowerCase().split('.').pop();
  if (['mp4', 'mov', 'webm', 'mkv', 'avi', 'm4v'].includes(ext)) return 'video';
  if (['mp3', 'wav', 'm4a', 'ogg', 'flac', 'aac'].includes(ext)) return 'audio';
  if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'].includes(ext)) return 'image';
  return null;
}

export async function ouvrirLivraison() {
  const dossier = await open({ directory: true, multiple: false, title: 'Choisis le dossier de livraison IA' });
  if (!dossier) return { ok: false, raison: 'annulé' };
  return await importerLivraison(dossier);
}

export async function importerLivraison(dossier) {
  const cheminJson = joindre(dossier, 'livraison.json');
  let brut;
  try { brut = await readTextFile(cheminJson); }
  catch (e) { return { ok: false, raison: 'livraison.json introuvable dans le dossier' }; }

  let plan;
  try { plan = JSON.parse(brut); }
  catch { return { ok: false, raison: 'livraison.json illisible (JSON cassé)' }; }

  if (plan.format !== 'cutbox-livraison-v1') {
    return { ok: false, raison: `Format inconnu : ${plan.format}. Attendu : cutbox-livraison-v1.` };
  }

  pousser(); // snapshot pour Ctrl+Z

  // Métadonnées projet
  if (plan.nom) projet.nom = plan.nom;
  if (plan.ratio) projet.ratio = plan.ratio;
  if (plan.resolution) projet.resolution = plan.resolution;
  if (plan.fps) projet.fps = plan.fps;
  if (plan.regles_utilisateur) projet.regles_utilisateur = plan.regles_utilisateur;

  // 1. Importer les médias
  const mapIds = {}; // id dans le plan → id dans Cutbox
  for (const m of (plan.medias || [])) {
    if (!m.fichier) continue;
    const chemin = joindre(dossier, m.fichier);
    const src = convertFileSrc(chemin);
    const type = m.type || typeDepuisFichier(m.fichier);
    if (!type) continue;
    const meta = await lireMetaMedia(src, type);
    const ajoute = ajouterMedia({
      chemin, src, type,
      nom: m.nom || m.fichier.split(/[\\/]/).pop(),
      vignette: type === 'image' ? src : null,
      ...meta,
    });
    mapIds[m.id] = ajoute.id;
  }

  // 2. Créer les pistes et poser les clips
  for (const pl of (plan.pistes || [])) {
    const piste = ajouterPiste(pl.type);
    if (pl.nom) piste.nom = pl.nom;
    for (const c of (pl.clips || [])) {
      const partiel = { debut_ms: c.debut_ms || 0 };

      if (pl.type === 'texte') {
        partiel.texte = c.texte || '';
        partiel.duree_ms = c.duree_ms || 2000;
        if (c.style) partiel.style = c.style;
      } else if (pl.type === 'effet') {
        partiel.effet_id = c.effet_id || c.effet || 'flou';
        partiel.duree_ms = c.duree_ms || 2000;
      } else {
        const mediaIdLocal = mapIds[c.media];
        if (!mediaIdLocal) continue;
        const media = projet.medias.find(x => x.id === mediaIdLocal);
        partiel.media = mediaIdLocal;
        partiel.in_ms = c.in_ms ?? 0;
        partiel.out_ms = c.out_ms ?? (media?.duree_ms || 5000);
        partiel.duree_ms = c.duree_ms ?? (partiel.out_ms - partiel.in_ms);
        if (c.vitesse != null) partiel.vitesse = c.vitesse;
        if (c.volume != null) partiel.volume = c.volume;
        if (c.filtre) partiel.filtre = c.filtre;
        if (c.effets) partiel.effets = c.effets;
        if (c.transform) partiel.transform = c.transform;
        if (c.cadrage) partiel.cadrage = c.cadrage;
        if (c.recadrage) partiel.recadrage = c.recadrage;
        if (c.transition_sortie) partiel.transition_sortie = c.transition_sortie;
        if (c.images_cles) partiel.images_cles = c.images_cles;
      }
      ajouterClip(piste.id, partiel);
    }
  }

  trierPistes();

  // 3. Marqueurs
  for (const mk of (plan.marqueurs || [])) {
    ajouterMarqueur(mk.ms || 0, mk.nom || '');
  }

  emit('projet:ouvert', projet);
  emit('medias:change', projet.medias);
  emit('timeline:change', projet.pistes);

  return {
    ok: true,
    nb_medias: Object.keys(mapIds).length,
    nb_pistes: plan.pistes?.length || 0,
    nb_clips: (plan.pistes || []).reduce((s, p) => s + (p.clips?.length || 0), 0),
  };
}

// Export inverse : écrire la structure actuelle au format livraison-v1
// (sans copier les fichiers, juste le JSON — utile pour qu'une IA externe
// reparte d'un modèle existant).
export function exporterStructureV1() {
  const mapIds = {};
  const medias = projet.medias.map((m, i) => {
    const lid = `m${i + 1}`;
    mapIds[m.id] = lid;
    return { id: lid, fichier: `medias/${m.nom}`, type: m.type };
  });
  const pistes = projet.pistes.map(p => ({
    type: p.type,
    nom: p.nom,
    clips: p.clips.map(c => {
      const base = { debut_ms: c.debut_ms, duree_ms: c.duree_ms };
      if (p.type === 'texte') return { ...base, texte: c.texte, style: c.style };
      if (p.type === 'effet') return { ...base, effet_id: c.effet_id };
      return {
        ...base,
        media: mapIds[c.media],
        in_ms: c.in_ms, out_ms: c.out_ms,
        vitesse: c.vitesse, volume: c.volume, filtre: c.filtre,
        effets: c.effets, transform: c.transform, cadrage: c.cadrage,
      };
    }),
  }));
  return {
    format: 'cutbox-livraison-v1',
    nom: projet.nom,
    ratio: projet.ratio,
    resolution: projet.resolution,
    fps: projet.fps,
    regles_utilisateur: projet.regles_utilisateur || '',
    medias,
    pistes,
    marqueurs: projet.marqueurs || [],
  };
}
