// Couche 8 : proxys automatiques.
// À l'import d'une vidéo lourde (>1080p ou >100 Mo), Cutbox génère en tâche de
// fond une version basse résolution 540p stockée dans cache/proxys à côté de Cutbox.exe.
// Le lecteur utilise le proxy pour l'aperçu fluide ; l'export utilise toujours
// la source d'origine pour la qualité finale.

import { emit } from './events.js';

const enCours = new Map();

export function devraitFaireProxy(media) {
  if (!media || media.type !== 'video') return false;
  if (media.src?.startsWith('data:')) return false;
  if (media.src?.startsWith('blob:')) return false;
  // Lit le profil de performance pour décider.
  const p = window.__cutbox_profil?.proxy;
  if (!p || p.actif === false) return false;
  const seuilH = p.seuil_hauteur || 1080;
  const seuilD = p.seuil_duree_ms || 60 * 1000;
  const trop_haut = (media.hauteur || 0) > seuilH;
  const trop_long = (media.duree_ms || 0) > seuilD;
  return trop_haut || trop_long;
}

export async function assurerProxy(media) {
  if (!devraitFaireProxy(media)) return null;
  if (media.proxy) return media.proxy;
  if (enCours.has(media.id)) return enCours.get(media.id);
  const prom = (async () => {
    try {
      const { invoke, convertFileSrc } = await import('@tauri-apps/api/core');
      const deja = await invoke('proxy_existe', { source: media.chemin });
      let chemin;
      if (deja) chemin = await invoke('proxy_chemin', { source: media.chemin });
      else {
        // Passe les paramètres du profil si disponibles
        const p = window.__cutbox_profil?.proxy;
        chemin = await invoke('creer_proxy', {
          source: media.chemin,
          hauteur: p?.hauteur || 540,
          fps: p?.fps || 24,
          debit: p?.debit || '800k',
        });
      }
      media.proxy = { chemin, src: convertFileSrc(chemin) };
      emit('proxy:pret', { mediaId: media.id, proxy: media.proxy });
      return media.proxy;
    } catch (e) {
      console.warn('[proxys] échec', media.nom, e);
      return null;
    } finally {
      enCours.delete(media.id);
    }
  })();
  enCours.set(media.id, prom);
  return prom;
}

// Fournit la src à utiliser dans le lecteur : proxy si dispo, sinon src native.
export function srcPourLecteur(media) {
  if (!media) return null;
  return media.proxy?.src || media.src;
}
