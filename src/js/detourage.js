// Détourage de fond via Remove.bg (API gratuite 50 images / mois avec clé).
// On télécharge une frame du clip, on envoie, on reçoit l'image sans fond.
// À terme, intégrer un modèle local type MediaPipe Selfie Segmentation.

import { getReglage } from './reglages.js';
import { projet } from './projet.js';

export async function detourerImage(cheminOuUrlImage) {
  const cle = getReglage('removebg_cle', '');
  if (!cle) { alert('Ajoute ta clé Remove.bg dans Réglages (gratuit : remove.bg/api).'); return null; }
  const form = new FormData();
  if (cheminOuUrlImage.startsWith('http') || cheminOuUrlImage.startsWith('data:')) {
    form.append('image_url', cheminOuUrlImage);
  } else {
    const r = await fetch(cheminOuUrlImage);
    const blob = await r.blob();
    form.append('image_file', blob);
  }
  form.append('size', 'auto');
  const r = await fetch('https://api.remove.bg/v1.0/removebg', {
    method: 'POST',
    headers: { 'X-Api-Key': cle },
    body: form,
  });
  if (!r.ok) { alert(`Remove.bg : ${r.status}`); return null; }
  const blob = await r.blob();
  return URL.createObjectURL(blob);
}

export async function detourerClipCourant() {
  const { getSelection } = await import('./timeline.js');
  const sel = getSelection();
  if (!sel || sel.piste.type !== 'video') { alert('Sélectionne un clip vidéo.'); return; }
  const media = projet.medias.find((m) => m.id === sel.clip.media);
  if (!media?.vignette) { alert('Pas de vignette disponible pour ce clip.'); return; }
  const url = await detourerImage(media.vignette);
  if (!url) return;
  // Pour l'instant, on ouvre l'image détourée dans une nouvelle fenêtre pour
  // que l'utilisateur la télécharge et l'importe comme calque.
  try {
    const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow');
    new WebviewWindow(`detour-${Date.now()}`, { url, title: 'Image détourée - clic droit → Enregistrer sous', width: 800, height: 900 });
  } catch {
    window.open(url, '_blank');
  }
  alert('Image détourée ouverte. Enregistre-la et importe-la comme calque.');
}
