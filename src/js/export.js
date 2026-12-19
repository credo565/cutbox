// Export MP4 H.264 via FFmpeg. Toute la composition de la piste vidéo.

import { invoke } from '@tauri-apps/api/core';
import { save } from '@tauri-apps/plugin-dialog';
import { projet } from './projet.js';
import { exporterSRT } from './sous-titres.js';
import { emit } from './events.js';

export async function exporter() {
  if (!projet.duree_ms) {
    alert('La timeline est vide.');
    return;
  }
  emit('export:lance');
  const piste = projet.pistes.find((p) => p.type === 'video' && p.clips.length);
  if (!piste) {
    alert('Pas de clip vidéo à exporter.');
    return;
  }

  const chemin = await save({
    title: 'Exporter en MP4',
    defaultPath: `${projet.nom || 'export'}.mp4`,
    filters: [{ name: 'MP4', extensions: ['mp4'] }],
  });
  if (!chemin) return;

  const clips = piste.clips
    .slice()
    .sort((a, b) => a.debut_ms - b.debut_ms)
    .map((c) => {
      const media = projet.medias.find((m) => m.id === c.media);
      return {
        source: media.chemin,
        debut_ms: c.debut_ms,
        offset_ms: c.offset_ms ?? 0,
        duree_ms: c.duree_ms,
        vitesse: c.vitesse ?? 1,
        sens_inverse: !!c.sens_inverse,
        fige: !!c.fige,
        filtre: c.filtre || 'aucun',
        effets: c.effets || [],
        transition_sortie: c.transition_sortie?.type || 'aucune',
        transition_duree_ms: c.transition_sortie?.duree_ms || 0,
        recadrage_x: c.recadrage?.x ?? 0,
        recadrage_y: c.recadrage?.y ?? 0,
        recadrage_l: c.recadrage?.l ?? 1,
        recadrage_h: c.recadrage?.h ?? 1,
        rotation: c.recadrage?.rotation ?? 0,
      };
    });

  const srt = exporterSRT().trim();
  try {
    await invoke('exporter_simple', {
      sortie: chemin,
      clips,
      resolution: projet.resolution,
      srt: srt || null,
    });
    alert(`Exporté : ${chemin}`);
  } catch (e) {
    alert(`Échec de l'export : ${e}`);
  }
}
