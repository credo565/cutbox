// Enregistrer / Ouvrir un fichier .cutbox (JSON).

import { save, open } from '@tauri-apps/plugin-dialog';
import { readTextFile, writeTextFile } from '@tauri-apps/plugin-fs';
import { projet, trierPistes } from './projet.js';
import { emit } from './events.js';

export async function enregistrer() {
  const chemin = await save({
    title: 'Enregistrer le projet Cutbox',
    defaultPath: `${projet.nom || 'projet'}.cutbox`,
    filters: [{ name: 'Projet Cutbox', extensions: ['cutbox'] }],
  });
  if (!chemin) return;
  const sortie = {
    cutbox: '0.1',
    projet: {
      nom: projet.nom,
      modifie: new Date().toISOString(),
      duree_ms: projet.duree_ms,
      ratio: projet.ratio,
      resolution: projet.resolution,
      fps: projet.fps,
    },
    medias: projet.medias.map((m) => ({
      id: m.id, chemin: m.chemin, type: m.type, nom: m.nom,
      duree_ms: m.duree_ms, largeur: m.largeur, hauteur: m.hauteur, fps: m.fps,
    })),
    pistes: projet.pistes,
    regles_utilisateur: projet.regles_utilisateur ?? null,
  };
  await writeTextFile(chemin, JSON.stringify(sortie, null, 2));
}

export async function ouvrir() {
  const chemin = await open({
    title: 'Ouvrir un projet Cutbox',
    multiple: false,
    filters: [{ name: 'Projet Cutbox', extensions: ['cutbox'] }],
  });
  if (!chemin) return;
  const txt = await readTextFile(chemin);
  const data = JSON.parse(txt);
  projet.nom = data.projet?.nom ?? 'Sans titre';
  projet.duree_ms = data.projet?.duree_ms ?? 0;
  projet.ratio = data.projet?.ratio ?? '9:16';
  projet.resolution = data.projet?.resolution ?? { l: 1080, h: 1920 };
  projet.fps = data.projet?.fps ?? 30;
  projet.medias = data.medias ?? [];
  projet.pistes = data.pistes ?? [];
  trierPistes();
  // Re-générer les src pour les médias (convertFileSrc) à l'ouverture
  const { convertFileSrc } = await import('@tauri-apps/api/core');
  for (const m of projet.medias) m.src = convertFileSrc(m.chemin);
  emit('medias:change', projet.medias);
  emit('timeline:change', projet.pistes);
  emit('duree:change', projet.duree_ms);
}
