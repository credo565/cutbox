// Récupère une photo adaptée pour chaque preset.
// 1) Si la clé Pexels de l'utilisateur est là, on passe par Pexels : image
//    thématique (ex. "coucher de soleil" pour le filtre "Chaud").
// 2) Sinon, on retombe sur picsum.photos avec un seed stable par preset :
//    marche hors clé, l'image reste la même d'une ouverture à l'autre.

import { getReglage } from './reglages.js';

const CLE_CACHE = 'cutbox-apercu-cache-v2';

function lireCache() {
  try { return JSON.parse(localStorage.getItem(CLE_CACHE) || '{}'); } catch { return {}; }
}
function ecrireCache(c) { localStorage.setItem(CLE_CACHE, JSON.stringify(c)); }

function seedPour(requete) {
  return 'cutbox-' + requete.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
}
function urlPicsum(requete) {
  return `https://picsum.photos/seed/${seedPour(requete)}/300/400`;
}

const enCours = new Map();

async function fetchPexels(requete) {
  const cle = getReglage('pexels_cle', '');
  if (!cle) return null;
  try {
    const r = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(requete)}&per_page=1&orientation=portrait&size=small`, {
      headers: { Authorization: cle },
    });
    if (!r.ok) return null;
    const d = await r.json();
    const ph = d.photos?.[0];
    return ph?.src?.medium || ph?.src?.small || null;
  } catch { return null; }
}

export async function urlPour(requete) {
  if (!requete) return null;
  const cache = lireCache();
  if (cache[requete]) return cache[requete];
  if (enCours.has(requete)) return enCours.get(requete);
  const prom = (async () => {
    // D'abord Pexels si clé ; sinon Picsum (toujours dispo).
    const urlPexels = await fetchPexels(requete);
    const url = urlPexels || urlPicsum(requete);
    const c = lireCache();
    c[requete] = url;
    ecrireCache(c);
    enCours.delete(requete);
    return url;
  })();
  enCours.set(requete, prom);
  return prom;
}

export function viderCacheApercu() {
  localStorage.removeItem(CLE_CACHE);
}
