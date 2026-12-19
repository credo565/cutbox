// Catalogues : filtres de couleur, effets visuels, transitions entre clips.
// Chaque entrée porte un rendu CSS (aperçu) et un rendu FFmpeg (export).

import { projet } from './projet.js';
import { getSelection } from './timeline.js';
import { emit } from './events.js';
import { pousser } from './historique.js';

// Chaque preset a sa propre "requête" vers Pexels pour afficher une photo
// adaptée à ce qu'il représente.
export const FILTRES = [
  { id: 'aucun',    nom: 'Aucun',        css: 'none', ff: '',                                                     requete: 'portrait woman natural light' },
  { id: 'chaud',    nom: 'Chaud',        css: 'saturate(1.2) hue-rotate(-10deg) brightness(1.05)',                ff: 'eq=saturation=1.2:gamma_r=1.05:gamma_b=0.95', requete: 'warm sunset portrait' },
  { id: 'froid',    nom: 'Froid',        css: 'saturate(1.1) hue-rotate(10deg) brightness(0.98)',                 ff: 'eq=saturation=1.1:gamma_r=0.95:gamma_b=1.1',  requete: 'blue hour cold winter portrait' },
  { id: 'nb',       nom: 'Noir & blanc', css: 'grayscale(1) contrast(1.1)',                                       ff: 'hue=s=0,eq=contrast=1.1',                      requete: 'black white portrait photography' },
  { id: 'vintage',  nom: 'Vintage',      css: 'sepia(0.6) contrast(0.95) brightness(1.05)',                       ff: 'curves=vintage',                               requete: 'vintage retro 70s street' },
  { id: 'eclat',    nom: 'Éclat',        css: 'saturate(1.35) contrast(1.1)',                                     ff: 'eq=saturation=1.35:contrast=1.1',              requete: 'vibrant colorful fashion portrait' },
  { id: 'doux',     nom: 'Doux',         css: 'brightness(1.06) contrast(0.92) saturate(0.95)',                   ff: 'eq=brightness=0.06:contrast=0.92:saturation=0.95', requete: 'soft pastel beauty portrait' },
];

export const EFFETS = [
  { id: 'aucun',    nom: 'Aucun',      css: '',                                                                 ff: '',              requete: 'portrait studio' },
  { id: 'flou',     nom: 'Flou',       css: 'filter: blur(8px)',                                                ff: 'boxblur=2:2',   requete: 'city lights bokeh night' },
  { id: 'vignette', nom: 'Vignette',   css: 'box-shadow: inset 0 0 120px rgba(0,0,0,.9)',                       ff: 'vignette',      requete: 'cinematic portrait dark' },
  { id: 'miroir',   nom: 'Miroir',     css: 'transform: scaleX(-1)',                                            ff: 'hflip',         requete: 'reflection water symmetry' },
  { id: 'zoom',     nom: 'Zoom lent',  css: 'transform: scale(1.1); transition: transform 3s linear',           ff: 'zoompan=z=\'min(zoom+0.0005,1.2)\':d=1', requete: 'landscape wide zoom mountain' },
  { id: 'secousse', nom: 'Secousse',   css: 'animation: cb-shake 0.25s infinite',                               ff: 'crop=iw-20:ih-20:random(10):random(10)', requete: 'action running sport dynamic' },
];

// Pour les transitions, deux images A → B illustrent la bascule.
export const TRANSITIONS = [
  { id: 'aucune',    nom: 'Coupe sèche',   duree: 0,   ff: null,        requeteA: 'street day photography',  requeteB: 'city night photography' },
  { id: 'fondu',     nom: 'Fondu',         duree: 500, ff: 'fade',      requeteA: 'woman smiling portrait',  requeteB: 'man smiling portrait' },
  { id: 'noir',      nom: 'Vers le noir',  duree: 500, ff: 'fadeblack', requeteA: 'sunset beach',            requeteB: 'starry night sky' },
  { id: 'blanc',     nom: 'Vers le blanc', duree: 500, ff: 'fadewhite', requeteA: 'autumn forest path',      requeteB: 'snow winter landscape' },
  { id: 'glisser-g', nom: 'Glisser ←',     duree: 500, ff: 'slideleft', requeteA: 'urban street scene',      requeteB: 'nature forest scene' },
  { id: 'glisser-d', nom: 'Glisser →',     duree: 500, ff: 'slideright', requeteA: 'mountain top view',       requeteB: 'ocean waves beach' },
  { id: 'zoom',      nom: 'Zoom',          duree: 500, ff: 'circleopen', requeteA: 'woman face close up',     requeteB: 'city skyline aerial' },
];

export function trouverFiltre(id) { return FILTRES.find((f) => f.id === id) || FILTRES[0]; }
export function trouverEffet(id)  { return EFFETS.find((e) => e.id === id) || EFFETS[0]; }
export function trouverTransition(id) { return TRANSITIONS.find((t) => t.id === id) || TRANSITIONS[0]; }

function clipCible(fallbackVideo = true) {
  const sel = getSelection();
  if (sel?.clip && sel.piste.type !== 'texte') return sel;
  if (!fallbackVideo) return null;
  for (const p of projet.pistes) if (p.type === 'video' && p.clips.length) return { clip: p.clips[0], piste: p };
  return null;
}

function verifierClipOuAvertir() {
  const sel = clipCible();
  if (!sel) {
    alert('Sélectionne d\'abord un clip vidéo sur la timeline.');
    return null;
  }
  return sel;
}

export function appliquerFiltre(filtreId) {
  const sel = verifierClipOuAvertir();
  if (!sel) return false;
  pousser({ type: 'filtre' });
  sel.clip.filtre = filtreId;
  emit('timeline:change', projet.pistes);
  emit('clip:selection', sel);
  emit('filtre:applique', filtreId);
  return true;
}

export function basculerEffet(effetId) {
  const sel = verifierClipOuAvertir();
  if (!sel) return false;
  pousser({ type: 'effet' });
  sel.clip.effets = sel.clip.effets || [];
  const i = sel.clip.effets.indexOf(effetId);
  if (i >= 0) sel.clip.effets.splice(i, 1);
  else if (effetId !== 'aucun') { sel.clip.effets.push(effetId); emit('effet:applique', effetId); }
  emit('timeline:change', projet.pistes);
  emit('clip:selection', sel);
  return true;
}

export function retirerEffets() {
  const sel = clipCible();
  if (!sel) return;
  pousser({ type: 'effet' });
  sel.clip.effets = [];
  emit('timeline:change', projet.pistes);
  emit('clip:selection', sel);
}

export function appliquerTransition(transitionId) {
  const sel = verifierClipOuAvertir();
  if (!sel) return false;
  // Vérifier qu'il y a un clip suivant sur la même piste
  const tris = [...sel.piste.clips].sort((a, b) => a.debut_ms - b.debut_ms);
  const i = tris.findIndex((c) => c.id === sel.clip.id);
  if (i < 0 || i >= tris.length - 1) {
    alert('Une transition se pose entre deux clips. Ajoute un deuxième clip à droite de celui-ci.');
    return false;
  }
  pousser({ type: 'transition' });
  const t = trouverTransition(transitionId);
  sel.clip.transition_sortie = transitionId === 'aucune'
    ? null
    : { type: transitionId, duree_ms: t.duree || 500 };
  emit('timeline:change', projet.pistes);
  emit('clip:selection', sel);
  if (transitionId !== 'aucune') emit('transition:applique', transitionId);
  return true;
}

export function appliquerTransitionATout(transitionId) {
  const t = trouverTransition(transitionId);
  pousser({ type: 'transition-tout' });
  for (const p of projet.pistes) {
    if (p.type !== 'video') continue;
    const tris = [...p.clips].sort((a, b) => a.debut_ms - b.debut_ms);
    for (let i = 0; i < tris.length - 1; i++) {
      tris[i].transition_sortie = transitionId === 'aucune'
        ? null
        : { type: transitionId, duree_ms: t.duree || 500 };
    }
  }
  emit('timeline:change', projet.pistes);
}

export function regleDureeTransition(clip, duree_ms) {
  if (!clip.transition_sortie) return;
  clip.transition_sortie.duree_ms = Math.max(50, Math.min(3000, Math.round(duree_ms)));
  emit('timeline:change', projet.pistes);
}

// Rendu CSS aggrégé pour un clip (filtre + effets).
export function cssAperçu(clip) {
  const filtre = trouverFiltre(clip.filtre || 'aucun').css;
  const filters = filtre && filtre !== 'none' ? [filtre] : [];
  const other = [];
  let transform = [];
  let anim = '';
  let box = '';
  for (const id of clip.effets || []) {
    const e = trouverEffet(id);
    if (!e.css) continue;
    for (const part of e.css.split(';').map((s) => s.trim())) {
      if (!part) continue;
      const [k, v] = part.split(':').map((s) => s.trim());
      if (k === 'filter') filters.push(v);
      else if (k === 'transform') transform.push(v);
      else if (k === 'animation') anim = v;
      else if (k === 'box-shadow') box = v;
      else other.push(part);
    }
  }
  return {
    filter: filters.join(' ') || 'none',
    transform: transform.join(' ') || 'none',
    animation: anim,
    boxShadow: box,
    extras: other,
  };
}
