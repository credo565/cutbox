// Nettoyage audio via FFmpeg : coupe-bas, débruitage spectral (afftdn),
// normalisation dynamique. Marche sans aucun service externe, directement
// sur le fichier source.

import { projet, ajouterMedia } from './projet.js';
import { emit } from './events.js';

export async function nettoyerClipAudio() {
  const { getSelection } = await import('./timeline.js');
  const sel = getSelection();
  if (!sel || sel.piste.type !== 'audio') { alert('Sélectionne un clip audio.'); return; }
  const media = projet.medias.find((m) => m.id === sel.clip.media);
  if (!media?.chemin) { alert('Média introuvable.'); return; }
  try {
    const { invoke, convertFileSrc } = await import('@tauri-apps/api/core');
    const chemin = await invoke('nettoyer_audio', { source: media.chemin });
    const nouv = ajouterMedia({
      chemin,
      src: convertFileSrc(chemin),
      nom: media.nom.replace(/\.[^.]+$/, '') + '_nettoye.wav',
      type: 'audio',
      duree_ms: media.duree_ms,
    });
    sel.clip.media = nouv.id;
    emit('timeline:change', projet.pistes);
    alert(`Audio nettoyé (coupe-bas 60 Hz, débruitage, normalisation). Le clip pointe maintenant sur la version propre.`);
  } catch (e) {
    alert(`Nettoyage échoué : ${e.message || e}`);
  }
}
