// Détection automatique des changements de plan dans une vidéo via FFmpeg
// (filtre scdet / scoring de différences de frames). On ajoute un marqueur
// à chaque changement détecté, puis on peut couper sur tous les marqueurs.

import { projet, ajouterMarqueur } from './projet.js';
import { emit } from './events.js';
import { getSelection } from './timeline.js';

export async function detecterScenes(seuil = 0.4) {
  const sel = getSelection();
  if (!sel || sel.piste.type !== 'video') {
    alert('Sélectionne un clip vidéo sur la timeline.');
    return 0;
  }
  const media = projet.medias.find((m) => m.id === sel.clip.media);
  if (!media?.chemin) { alert('Média introuvable.'); return 0; }
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    const timestamps = await invoke('detecter_scenes', { source: media.chemin, seuil });
    if (!Array.isArray(timestamps)) return 0;
    // Les timestamps sont en secondes dans la source. On les convertit en
    // millisecondes sur la timeline en tenant compte de l'offset et de la vitesse.
    const v = sel.clip.vitesse || 1;
    let n = 0;
    for (const t of timestamps) {
      const srcMs = t * 1000;
      const dansClip = (srcMs - (sel.clip.offset_ms ?? 0)) / v;
      if (dansClip > 0 && dansClip < sel.clip.duree_ms) {
        ajouterMarqueur(sel.clip.debut_ms + dansClip, 'scène');
        n++;
      }
    }
    emit('timeline:change', projet.pistes);
    alert(`${n} changement(s) de plan détecté(s). Utilise "Couper sur tous les marqueurs" (Shift+C) pour diviser.`);
    return n;
  } catch (e) {
    alert(`Détection scènes échouée : ${e.message || e}`);
    return 0;
  }
}
