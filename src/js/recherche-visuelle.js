// §17.7 — Recherche de clips par contenu visuel.
// À l'import d'une vidéo ou image, on envoie la vignette à Groq Vision
// (llama-3.2-11b-vision-preview, gratuit) et on stocke la description.
// L'utilisateur tape "homme qui sourit" dans la barre de recherche Médias :
// Cutbox filtre sur le texte des descriptions (+ noms de fichiers).

import { getReglage } from './reglages.js';
import { projet } from './projet.js';
import { emit } from './events.js';

const enCours = new Map();

async function dataUrlToBase64(url) {
  if (url.startsWith('data:')) return url;
  // On ne peut pas envoyer de chemin local à Groq ; il faut une data URL.
  const r = await fetch(url);
  const blob = await r.blob();
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = reject;
    fr.readAsDataURL(blob);
  });
}

export async function decrireMedia(media) {
  if (!media || media.description) return media.description;
  if (!media.vignette) return null;
  if (enCours.has(media.id)) return enCours.get(media.id);
  const cle = getReglage('groq_cle', '');
  if (!cle) return null;
  const auto = getReglage('description_auto', true);
  if (auto === false) return null;

  const prom = (async () => {
    try {
      const b64 = await dataUrlToBase64(media.vignette);
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${cle}`,
        },
        body: JSON.stringify({
          model: 'llama-3.2-11b-vision-preview',
          messages: [{
            role: 'user',
            content: [
              { type: 'text', text: 'Décris cette image en une phrase courte en français. Mentionne les sujets (personnes, objets), l\'ambiance et le décor. Pas plus de 20 mots.' },
              { type: 'image_url', image_url: { url: b64 } },
            ],
          }],
          max_tokens: 100,
          temperature: 0.2,
        }),
      });
      if (!r.ok) throw new Error(`Groq Vision ${r.status}`);
      const d = await r.json();
      const desc = d.choices?.[0]?.message?.content?.trim() || '';
      media.description = desc;
      emit('medias:change', projet.medias);
      return desc;
    } catch (e) {
      console.warn('[visuelle]', media.nom, e.message);
      return null;
    } finally {
      enCours.delete(media.id);
    }
  })();
  enCours.set(media.id, prom);
  return prom;
}

// Décrit en arrière-plan tous les médias non encore décrits, à cadence douce.
export async function decrireManquants() {
  for (const m of projet.medias) {
    if (!m.description && (m.type === 'video' || m.type === 'image')) {
      await decrireMedia(m);
      await new Promise((r) => setTimeout(r, 300));
    }
  }
}

// Normalisation : minuscule, sans accent, sans ponctuation
function norm(s) {
  return (s || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

export function chercherDansMedias(requete) {
  const q = norm(requete);
  if (!q) return projet.medias;
  const mots = q.split(' ').filter(Boolean);
  return projet.medias.filter((m) => {
    const texte = norm(`${m.nom || ''} ${m.description || ''}`);
    return mots.every((mot) => texte.includes(mot));
  });
}
