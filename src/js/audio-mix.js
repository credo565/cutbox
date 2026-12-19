// Mélange audio simple : un HTMLAudioElement par clip audio, synchronisé
// sur la tête de lecture. Le son du clip vidéo continue d'être lu par le
// <video> du lecteur (couche 1). Les pistes audio viennent s'ajouter par-dessus.

import { projet, trouverMedia, soloActifSurType } from './projet.js';
import { on } from './events.js';

const elements = new Map(); // clipId -> HTMLAudioElement
let enLecture = false;

function assurer(clip) {
  let el = elements.get(clip.id);
  if (el) return el;
  const m = trouverMedia(clip.media);
  if (!m?.src) return null;
  el = new Audio();
  el.preload = 'auto';
  el.src = m.src;
  elements.set(clip.id, el);
  return el;
}

function nettoyerDisparus() {
  const vivants = new Set();
  for (const p of projet.pistes) for (const c of p.clips) vivants.add(c.id);
  for (const [id, el] of elements) {
    if (!vivants.has(id)) {
      el.pause();
      el.removeAttribute('src');
      elements.delete(id);
    }
  }
}

function volumeAvecImagesCles(clip, dansTl) {
  const base = clip.volume ?? 1;
  const kf = (clip.images_cles ?? []).filter((k) => k.prop === 'volume');
  if (!kf.length) return base;
  const tris = [...kf].sort((a, b) => a.t_ms - b.t_ms);
  if (dansTl <= tris[0].t_ms) return tris[0].valeur;
  if (dansTl >= tris[tris.length - 1].t_ms) return tris[tris.length - 1].valeur;
  for (let i = 0; i < tris.length - 1; i++) {
    const a = tris[i], b = tris[i + 1];
    if (dansTl >= a.t_ms && dansTl <= b.t_ms) {
      const t = (dansTl - a.t_ms) / Math.max(1, b.t_ms - a.t_ms);
      return a.valeur + (b.valeur - a.valeur) * t;
    }
  }
  return base;
}

function synchroniser(teteMs) {
  const pistes = projet.pistes.filter((p) => p.type === 'audio');
  const soloAudio = soloActifSurType('audio');
  for (const piste of pistes) {
    // Si un solo est actif sur l'audio, seule la (ou les) piste solo joue.
    const masque = piste.muet || (soloAudio && !piste.solo) ? 0 : 1;
    for (const clip of piste.clips) {
      const el = assurer(clip);
      if (!el) continue;
      const debut = clip.debut_ms;
      const fin = clip.debut_ms + clip.duree_ms;
      const dansClip = teteMs >= debut && teteMs < fin;
      const vit = clip.vitesse || 1;
      el.playbackRate = vit;
      const volKf = volumeAvecImagesCles(clip, teteMs - debut);
      el.volume = Math.max(0, Math.min(1, masque * volKf));
      if (dansClip) {
        // temps consommé dans le média = (temps dans le clip) × vitesse + offset
        const localSec = ((teteMs - debut) * vit + (clip.offset_ms ?? 0)) / 1000;
        if (Math.abs(el.currentTime - localSec) > 0.25) {
          try { el.currentTime = localSec; } catch (_) {}
        }
        if (enLecture && el.paused) el.play().catch(() => {});
        if (!enLecture && !el.paused) el.pause();
      } else if (!el.paused) {
        el.pause();
      }
    }
  }
}

function pauseTout() {
  for (const el of elements.values()) if (!el.paused) el.pause();
}

export function monterAudioMix() {
  on('lecteur:temps', synchroniser);
  on('lecteur:etat', (etat) => {
    enLecture = etat === 'lecture';
    if (!enLecture) pauseTout();
  });
  on('timeline:change', nettoyerDisparus);
  // Hook de debug : expose les éléments audio pour les tests.
  if (typeof window !== 'undefined' && window.__cutbox) {
    window.__cutbox.audioMix = { elements, synchroniser };
  }
}
