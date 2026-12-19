// Petits outils du quotidien (§17).

import { projet, ajouterImageCle } from './projet.js';
import { emit } from './events.js';
import { getTeteMs, diviserAuxMarqueurs } from './timeline.js';
import { pousser } from './historique.js';

// ---------- Marquage rapide pendant la lecture ----------
// L'utilisateur appuie plusieurs fois sur M (ou un raccourci) pendant la
// lecture pour poser des marqueurs à chaque endroit où il veut couper, puis
// une seule action découpe tout.
export function fluxMarquageRapide() {
  // Pose un marqueur à la tête, visible aussitôt
  const tms = getTeteMs();
  const m = { id: 'mk' + Math.random().toString(36).slice(2, 8), ms: tms, nom: '' };
  projet.marqueurs.push(m);
  projet.marqueurs.sort((a, b) => a.ms - b.ms);
  emit('marqueurs:change', projet.marqueurs);
}

export function cutterTousLesMarqueurs() {
  pousser({ type: 'marquage-rapide-cut' });
  diviserAuxMarqueurs();
  // On efface les marqueurs après le découpage pour nettoyer.
  projet.marqueurs = [];
  emit('marqueurs:change', projet.marqueurs);
}

// ---------- Favoris de réglages ----------
// Enregistrer l'état complet du clip sélectionné (vitesse, courbe, filtre,
// effets, recadrage, style de texte) et l'appliquer à un autre clip en un clic.

const CLE_FAV = 'cutbox-favoris-reglages';

function lireFavoris() {
  try { return JSON.parse(localStorage.getItem(CLE_FAV) || '[]'); } catch { return []; }
}
function ecrireFavoris(l) { localStorage.setItem(CLE_FAV, JSON.stringify(l)); }

export function enregistrerFavori(clip, nom) {
  if (!clip || !nom?.trim()) return null;
  const favori = {
    id: 'fav-' + Date.now().toString(36),
    nom: nom.trim(),
    date: new Date().toISOString(),
    // On garde seulement les réglages "universels", pas la durée ni la position
    reglages: {
      vitesse: clip.vitesse,
      sens_inverse: clip.sens_inverse,
      volume: clip.volume,
      filtre: clip.filtre,
      effets: [...(clip.effets || [])],
      recadrage: clip.recadrage ? { ...clip.recadrage } : undefined,
      transform: clip.transform ? { ...clip.transform } : undefined,
      ajustement: clip.ajustement ? { ...clip.ajustement } : undefined,
      style: clip.style ? { ...clip.style } : undefined,
    },
  };
  const liste = lireFavoris();
  liste.unshift(favori);
  ecrireFavoris(liste.slice(0, 50));
  return favori;
}

export function appliquerFavori(id, clip, piste) {
  const f = lireFavoris().find((x) => x.id === id);
  if (!f || !clip) return false;
  Object.assign(clip, f.reglages);
  emit('timeline:change', projet.pistes);
  emit('clip:selection', { clip, piste });
  return true;
}

export function supprimerFavori(id) {
  ecrireFavoris(lireFavoris().filter((f) => f.id !== id));
}

export function getFavoris() { return lireFavoris(); }

export function ouvrirFavorisModal(clipCourant, pisteCourante) {
  const liste = lireFavoris();
  const fond = document.createElement('div');
  fond.className = 'modal-fond';
  fond.innerHTML = `
    <div class="modal modal-large">
      <h3>Favoris de réglages</h3>
      <p class="aide">Enregistre l'ensemble vitesse + filtre + effets + recadrage + style d'un clip et applique-le à un autre en un clic.</p>
      <div class="hist-liste" id="fav-liste">${liste.length ? '' : '<div class="bib-etat">Aucun favori.</div>'}</div>
      <div class="modal-boutons">
        <button class="btn btn-primary" id="fav-ajouter" ${clipCourant ? '' : 'disabled title="Sélectionne d\\'abord un clip"'}>+ Enregistrer les réglages du clip sélectionné</button>
        <div style="flex:1"></div>
        <button class="btn" data-fermer>Fermer</button>
      </div>
    </div>
  `;
  const l = fond.querySelector('#fav-liste');
  for (const f of liste) {
    const li = document.createElement('div');
    li.className = 'hist-ligne';
    const r = f.reglages;
    const desc = [];
    if (r.vitesse && r.vitesse !== 1) desc.push(`${r.vitesse.toFixed(2)}×`);
    if (r.filtre && r.filtre !== 'aucun') desc.push(`filtre ${r.filtre}`);
    if (r.effets?.length) desc.push(`${r.effets.length} effet(s)`);
    if (r.recadrage && r.recadrage.l < 1) desc.push('recadré');
    li.innerHTML = `
      <div>
        <strong>${f.nom}</strong>
        <div class="hist-meta">${desc.join(' · ') || 'réglages mémorisés'}</div>
      </div>
      <div style="display:flex;gap:4px">
        <button class="btn btn-primary" data-app="${f.id}" ${clipCourant ? '' : 'disabled'}>Appliquer</button>
        <button class="btn btn-ghost" data-sup="${f.id}">Supprimer</button>
      </div>
    `;
    l.appendChild(li);
  }
  document.body.appendChild(fond);
  fond.querySelector('#fav-ajouter').addEventListener('click', () => {
    const nom = prompt('Nom du favori (ex. "Accélération 5× + courbe pro") :');
    if (!nom) return;
    enregistrerFavori(clipCourant, nom);
    fond.remove();
    ouvrirFavorisModal(clipCourant, pisteCourante);
  });
  fond.querySelectorAll('[data-app]').forEach((b) => {
    b.addEventListener('click', () => {
      appliquerFavori(b.dataset.app, clipCourant, pisteCourante);
      fond.remove();
    });
  });
  fond.querySelectorAll('[data-sup]').forEach((b) => {
    b.addEventListener('click', () => {
      if (!confirm('Supprimer ce favori ?')) return;
      supprimerFavori(b.dataset.sup);
      fond.remove();
      ouvrirFavorisModal(clipCourant, pisteCourante);
    });
  });
  fond.querySelector('[data-fermer]').addEventListener('click', () => fond.remove());
  fond.addEventListener('click', (e) => { if (e.target === fond) fond.remove(); });
}
