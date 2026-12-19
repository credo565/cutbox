// Bibliothèque en ligne : recherche fusionnée sur plusieurs sources,
// cache local, favoris. Bascule silencieuse si une source est en panne.

import { getReglage, setReglage } from './reglages.js';
import { invoke } from '@tauri-apps/api/core';
import { ajouterMedia } from './projet.js';
import { emit } from './events.js';

// ---- Sources ----

async function chercherPexelsVideo(q, page = 1) {
  const cle = getReglage('pexels_cle', '');
  if (!cle) throw new Error('pas-de-cle');
  const r = await fetch(`https://api.pexels.com/videos/search?query=${encodeURIComponent(q)}&per_page=24&orientation=portrait&page=${page}`, {
    headers: { Authorization: cle },
  });
  if (!r.ok) throw new Error(`pexels ${r.status}`);
  const d = await r.json();
  return (d.videos || []).map((v) => {
    const fichier = v.video_files.find((f) => f.quality === 'hd') || v.video_files[0];
    return {
      id: `pexels-v-${v.id}`,
      source: 'Pexels',
      type: 'video',
      titre: v.user?.name ? `par ${v.user.name}` : `vidéo ${v.id}`,
      apercu: v.image,
      url: fichier.link,
      ext: 'mp4',
      duree_ms: (v.duration || 0) * 1000,
      largeur: fichier.width,
      hauteur: fichier.height,
      licence: 'Pexels (gratuit, pas d\'attribution requise)',
      page: v.url,
    };
  });
}

async function chercherPexelsImage(q, page = 1) {
  const cle = getReglage('pexels_cle', '');
  if (!cle) throw new Error('pas-de-cle');
  const r = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&per_page=24&orientation=portrait&page=${page}`, {
    headers: { Authorization: cle },
  });
  if (!r.ok) throw new Error(`pexels ${r.status}`);
  const d = await r.json();
  return (d.photos || []).map((p) => ({
    id: `pexels-p-${p.id}`,
    source: 'Pexels',
    type: 'image',
    titre: p.photographer ? `par ${p.photographer}` : `photo ${p.id}`,
    apercu: p.src?.medium,
    url: p.src?.original,
    ext: 'jpg',
    largeur: p.width,
    hauteur: p.height,
    licence: 'Pexels (gratuit)',
    page: p.url,
  }));
}

async function chercherPixabayVideo(q, page = 1) {
  const cle = getReglage('pixabay_cle', '');
  if (!cle) throw new Error('pas-de-cle');
  const r = await fetch(`https://pixabay.com/api/videos/?key=${cle}&q=${encodeURIComponent(q)}&per_page=24&page=${page}`);
  if (!r.ok) throw new Error(`pixabay ${r.status}`);
  const d = await r.json();
  return (d.hits || []).map((v) => {
    const f = v.videos?.medium || v.videos?.small || Object.values(v.videos || {})[0] || {};
    return {
      id: `pixabay-v-${v.id}`,
      source: 'Pixabay',
      type: 'video',
      titre: v.user ? `par ${v.user}` : `vidéo ${v.id}`,
      apercu: `https://i.vimeocdn.com/video/${v.picture_id}_295x166.jpg`,
      url: f.url,
      ext: 'mp4',
      duree_ms: (v.duration || 0) * 1000,
      largeur: f.width,
      hauteur: f.height,
      licence: 'Pixabay (gratuit)',
      page: v.pageURL,
    };
  });
}

async function chercherPixabayMusique(q, page = 1) {
  // Pixabay audio n'est pas exposé via leur API publique officielle.
  // On laisse ce point ouvert — à remplacer par Jamendo / FMA plus tard.
  return [];
}

async function populairePexelsVideo(page = 1) {
  const cle = getReglage('pexels_cle', '');
  if (!cle) throw new Error('pas-de-cle');
  const r = await fetch(`https://api.pexels.com/videos/popular?per_page=24&page=${page}&min_duration=3&max_duration=30`, {
    headers: { Authorization: cle },
  });
  if (!r.ok) throw new Error(`pexels ${r.status}`);
  const d = await r.json();
  return (d.videos || []).map((v) => {
    const f = v.video_files.find((x) => x.quality === 'hd') || v.video_files[0];
    return {
      id: `pexels-v-${v.id}`,
      source: 'Pexels',
      type: 'video',
      titre: v.user?.name ? `par ${v.user.name}` : `vidéo ${v.id}`,
      apercu: v.image,
      url: f.link,
      ext: 'mp4',
      duree_ms: (v.duration || 0) * 1000,
      largeur: f.width,
      hauteur: f.height,
      licence: 'Pexels (gratuit)',
      page: v.url,
    };
  });
}

async function populairePixabayVideo(page = 1) {
  const cle = getReglage('pixabay_cle', '');
  if (!cle) throw new Error('pas-de-cle');
  const r = await fetch(`https://pixabay.com/api/videos/?key=${cle}&per_page=24&page=${page}&order=popular`);
  if (!r.ok) throw new Error(`pixabay ${r.status}`);
  const d = await r.json();
  return (d.hits || []).map((v) => {
    const f = v.videos?.medium || v.videos?.small || Object.values(v.videos || {})[0] || {};
    return {
      id: `pixabay-v-${v.id}`,
      source: 'Pixabay',
      type: 'video',
      titre: v.user ? `par ${v.user}` : `vidéo ${v.id}`,
      apercu: `https://i.vimeocdn.com/video/${v.picture_id}_295x166.jpg`,
      url: f.url,
      ext: 'mp4',
      duree_ms: (v.duration || 0) * 1000,
      largeur: f.width,
      hauteur: f.height,
      licence: 'Pixabay (gratuit)',
      page: v.pageURL,
    };
  });
}

export async function populaire(type = 'video', page = 1) {
  const fns = type === 'image' ? [chercherPexelsImage.bind(null, 'portrait')] : [populairePexelsVideo, populairePixabayVideo];
  const out = [];
  const err = [];
  await Promise.all(fns.map(async (fn) => {
    try { out.push(...(await fn(page))); } catch (e) { err.push(e.message || e); }
  }));
  if (!out.length && err.length) throw new Error(err.join(' / '));
  return melanger(out);
}

export const CATEGORIES = [
  'nature', 'ville', 'voyage', 'sport', 'cuisine', 'business',
  'technologie', 'musique', 'famille', 'animaux', 'mer', 'coucher de soleil',
];

// ---- Fusion silencieuse ----

const SOURCES_VIDEO = [chercherPexelsVideo, chercherPixabayVideo];
const SOURCES_IMAGE = [chercherPexelsImage];

export async function chercher(q, type = 'video', page = 1) {
  if (!q?.trim()) return [];
  const sources = type === 'image' ? SOURCES_IMAGE : SOURCES_VIDEO;
  const resultats = [];
  const erreurs = [];
  await Promise.all(sources.map(async (fn) => {
    try {
      const l = await fn(q, page);
      resultats.push(...l);
    } catch (e) {
      erreurs.push(`${fn.name} : ${e.message || e}`);
    }
  }));
  if (!resultats.length && erreurs.length) {
    throw new Error(erreurs.join(' / '));
  }
  // Mélange les sources pour que l'utilisateur ne voie pas 24 Pexels puis 24 Pixabay.
  return melanger(resultats);
}

function melanger(arr) {
  const out = [];
  const parSource = {};
  for (const x of arr) (parSource[x.source] = parSource[x.source] || []).push(x);
  const noms = Object.keys(parSource);
  let i = 0;
  while (out.length < arr.length) {
    const s = noms[i % noms.length];
    const n = parSource[s]?.shift();
    if (n) out.push(n);
    i++;
    if (i > arr.length * 2) break;
  }
  return out;
}

// ---- Téléchargement + ajout au projet ----

export async function telecharger(item) {
  const nom = `${item.source}-${item.id}.${item.ext}`;
  const chemin = await invoke('telecharger_vers_cache', { url: item.url, nomFichier: nom });
  const { convertFileSrc } = await import('@tauri-apps/api/core');
  const media = ajouterMedia({
    chemin,
    src: convertFileSrc(chemin),
    nom,
    type: item.type === 'image' ? 'video' : item.type,
    duree_ms: item.duree_ms || 5000,
    vignette: item.apercu,
    source: item.source,
    licence: item.licence,
  });
  return media;
}

// ---- Favoris ----

const CLE_FAV = 'cutbox-favoris';

export function getFavoris() {
  try { return JSON.parse(localStorage.getItem(CLE_FAV) || '[]'); } catch { return []; }
}

export function estFavori(id) {
  return getFavoris().some((f) => f.id === id);
}

export function basculerFavori(item) {
  const liste = getFavoris();
  const i = liste.findIndex((f) => f.id === item.id);
  if (i >= 0) liste.splice(i, 1);
  else liste.push(item);
  localStorage.setItem(CLE_FAV, JSON.stringify(liste));
  emit('favoris:change', liste);
  return i < 0;
}
