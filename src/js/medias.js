// Import de médias : bouton + glisser-déposer.
// On lit les métadonnées via HTMLVideoElement/HTMLAudioElement.

import { open } from '@tauri-apps/plugin-dialog';
import { convertFileSrc } from '@tauri-apps/api/core';
import { ajouterMedia } from './projet.js';
import { on } from './events.js';
import { demarrerGlisser } from './drag.js';

const EXT_VIDEO = ['mp4', 'mov', 'webm', 'mkv', 'avi', 'm4v'];
const EXT_AUDIO = ['mp3', 'wav', 'aac', 'ogg', 'm4a', 'flac'];
const EXT_IMAGE = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'];

function typeMedia(chemin) {
  const ext = chemin.split('.').pop()?.toLowerCase();
  if (EXT_VIDEO.includes(ext)) return 'video';
  if (EXT_AUDIO.includes(ext)) return 'audio';
  if (EXT_IMAGE.includes(ext)) return 'image';
  return null;
}

function nomFichier(chemin) {
  return chemin.replace(/\\/g, '/').split('/').pop() ?? chemin;
}

async function lireMetadonneesVideo(src) {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    v.src = src;
    v.onloadedmetadata = () => {
      resolve({
        duree_ms: Math.round(v.duration * 1000),
        largeur: v.videoWidth,
        hauteur: v.videoHeight,
        fps: 30,
      });
    };
    v.onerror = () => reject(new Error('Impossible de lire la vidéo'));
  });
}

async function lireMetadonneesAudio(src) {
  return new Promise((resolve, reject) => {
    const a = document.createElement('audio');
    a.preload = 'metadata';
    a.src = src;
    a.onloadedmetadata = () => resolve({ duree_ms: Math.round(a.duration * 1000) });
    a.onerror = () => reject(new Error('Impossible de lire l\'audio'));
  });
}

async function genererVignette(src) {
  return new Promise((resolve) => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    v.crossOrigin = 'anonymous';
    v.src = src;
    v.onloadedmetadata = () => {
      v.currentTime = Math.min(0.5, (v.duration || 1) / 10);
    };
    v.onseeked = () => {
      const c = document.createElement('canvas');
      const ratio = v.videoWidth / v.videoHeight;
      c.width = 160;
      c.height = Math.round(160 / ratio);
      c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.7));
    };
    v.onerror = () => resolve(null);
  });
}

// Extrait N frames à des positions régulières → une image "filmstrip" horizontale.
async function genererFilmstrip(src, nbFrames, hauteur = 44) {
  nbFrames = nbFrames || window.__cutbox_profil?.filmstrip?.nbFrames || 12;
  return new Promise((resolve) => {
    const v = document.createElement('video');
    v.preload = 'auto';
    v.muted = true;
    v.crossOrigin = 'anonymous';
    v.src = src;
    v.addEventListener('loadedmetadata', async () => {
      const ratio = (v.videoWidth / v.videoHeight) || 16 / 9;
      const largeur = Math.round(hauteur * ratio);
      const canvas = document.createElement('canvas');
      canvas.width = largeur * nbFrames;
      canvas.height = hauteur;
      const g = canvas.getContext('2d');
      const duree = v.duration || 1;
      for (let i = 0; i < nbFrames; i++) {
        const t = ((i + 0.5) / nbFrames) * duree;
        await new Promise((r) => {
          const onSeeked = () => { v.removeEventListener('seeked', onSeeked); r(); };
          v.addEventListener('seeked', onSeeked);
          try { v.currentTime = Math.min(duree - 0.05, Math.max(0, t)); } catch { r(); }
        });
        g.drawImage(v, i * largeur, 0, largeur, hauteur);
      }
      resolve({ data: canvas.toDataURL('image/jpeg', 0.75), largeur, hauteur, nb: nbFrames });
    }, { once: true });
    v.addEventListener('error', () => resolve(null), { once: true });
  });
}

export async function importerDepuisChemins(chemins) {
  const ajoutes = [];
  for (const chemin of chemins) {
    const type = typeMedia(chemin);
    if (!type) continue;
    const src = convertFileSrc(chemin);
    try {
      let meta = { duree_ms: 0 };
      let vignette = null;
      if (type === 'video') {
        meta = await lireMetadonneesVideo(src);
        vignette = await genererVignette(src);
      } else if (type === 'audio') {
        meta = await lireMetadonneesAudio(src);
      } else if (type === 'image') {
        meta = { duree_ms: 5000 };
        vignette = src;
      }
      const m = ajouterMedia({ chemin, src, type, nom: nomFichier(chemin), vignette, ...meta });
      ajoutes.push(m);
      // Filmstrip en tâche de fond (ne bloque pas l'import des autres)
      if (type === 'video') {
        genererFilmstrip(src).then(async (fs) => {
          if (!fs) return;
          m.filmstrip = fs;
          const { emit } = await import('./events.js');
          const { projet } = await import('./projet.js');
          emit('timeline:change', projet.pistes);
        }).catch(() => {});
        // Proxy auto si vidéo lourde (fond discret)
        import('./proxys.js').then((p) => p.assurerProxy(m)).catch(() => {});
      }
      // Description visuelle via Groq Vision (en fond, après vignette prête)
      if (type === 'video' || type === 'image') {
        import('./recherche-visuelle.js').then((rv) => rv.decrireMedia(m)).catch(() => {});
      }
      // Adapter le ratio du projet au premier média vidéo/image sans clips posés.
      if ((type === 'video' || type === 'image') && m.largeur && m.hauteur) {
        const { projet } = await import('./projet.js');
        const aucunClip = projet.pistes.every((p) => !p.clips?.length);
        if (aucunClip) {
          projet.resolution = { l: m.largeur, h: m.hauteur };
          projet.ratio = `${m.largeur}:${m.hauteur}`;
          const { emit } = await import('./events.js');
          emit('ratio:change', projet.ratio);
        }
      }
    } catch (e) {
      console.warn(`[medias] ${chemin} ignoré :`, e.message);
    }
  }
  return ajoutes;
}

export async function ouvrirDialogue() {
  const result = await open({
    multiple: true,
    filters: [
      { name: 'Médias', extensions: [...EXT_VIDEO, ...EXT_AUDIO, ...EXT_IMAGE] },
      { name: 'Vidéos', extensions: EXT_VIDEO },
      { name: 'Audio', extensions: EXT_AUDIO },
      { name: 'Images', extensions: EXT_IMAGE },
    ],
  });
  if (!result) return;
  const chemins = Array.isArray(result) ? result : [result];
  await importerDepuisChemins(chemins);
}

function dureeFormat(ms) {
  const s = Math.round(ms / 1000);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function iconeType(type) {
  if (type === 'video') return '🎬';
  if (type === 'audio') return '🎵';
  if (type === 'image') return '🖼';
  return '📄';
}

export function monterListeMedias(container) {
  let filtreQ = '';
  let barreHTML = `
    <div class="media-recherche">
      <input type="search" id="media-q" placeholder="🔍 Chercher (ex. « homme qui sourit »)" />
    </div>
  `;
  function rendre(medias) {
    const { chercherDansMedias } = window.__cutbox?.rechVis || {};
    const liste = filtreQ && chercherDansMedias ? chercherDansMedias(filtreQ) : medias;
    if (!liste.length && !medias.length) {
      container.innerHTML = barreHTML + `<div class="welcome" style="font-size:12px">Glisse tes rushs ici<br/>ou clique sur + Importer</div>`;
      attacherBarre();
      return;
    }
    container.innerHTML = barreHTML;
    attacherBarre();
    if (!liste.length) {
      const vide = document.createElement('div');
      vide.className = 'bib-etat';
      vide.textContent = `Aucun média ne correspond à « ${filtreQ} ».`;
      container.appendChild(vide);
      return;
    }
    const grille = document.createElement('div');
    grille.className = 'media-grille';
    for (const m of liste) {
      const el = document.createElement('div');
      el.className = 'media-item';
      el.draggable = true;
      el.dataset.mediaId = m.id;
      const desc = m.description ? `<div class="media-desc" title="${m.description.replace(/"/g,'&quot;')}">${m.description}</div>` : '';
      el.innerHTML = `
        <div class="media-vignette">
          ${m.vignette ? `<img src="${m.vignette}" alt="" />` : `<span class="media-icone">${iconeType(m.type)}</span>`}
          <span class="media-duree">${dureeFormat(m.duree_ms)}</span>
        </div>
        <div class="media-nom" title="${m.nom}">${m.nom}</div>
        ${desc}
      `;
      el.draggable = false;
      el.addEventListener('pointerdown', (ev) => {
        if (ev.button !== 0) return;
        // petit seuil pour distinguer clic / drag
        const x0 = ev.clientX, y0 = ev.clientY;
        const onMove = (e) => {
          if (Math.hypot(e.clientX - x0, e.clientY - y0) > 4) {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            demarrerGlisser(e, { type: 'media', mediaId: m.id }, m.nom);
          }
        };
        const onUp = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      });
      el.addEventListener('dblclick', () => {
        window.dispatchEvent(new CustomEvent('cutbox:preview', { detail: m }));
      });
      grille.appendChild(el);
    }
    container.appendChild(grille);
  }
  function attacherBarre() {
    const q = container.querySelector('#media-q');
    if (!q) return;
    q.value = filtreQ;
    q.addEventListener('input', () => {
      filtreQ = q.value;
      const { projet } = window.__cutbox || {};
      rendre(projet?.medias || []);
      const q2 = container.querySelector('#media-q');
      if (q2) { q2.focus(); q2.setSelectionRange(q.value.length, q.value.length); }
    });
  }
  on('medias:change', rendre);
  rendre([]);
}

export function brancherGlisserDeposer(zone) {
  zone.addEventListener('dragover', (e) => {
    if (e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
      zone.classList.add('drop-cible');
    }
  });
  zone.addEventListener('dragleave', () => zone.classList.remove('drop-cible'));
  zone.addEventListener('drop', async (e) => {
    zone.classList.remove('drop-cible');
    if (!e.dataTransfer.files.length) return;
    e.preventDefault();
    // En Tauri, les fichiers glissés remontent via l'event listen('tauri://file-drop')
    // Ce handler HTML fonctionne surtout en navigateur (dev). Voir main.js pour Tauri.
  });
}
