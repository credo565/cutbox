// Panneau Bibliothèque en ligne + Favoris. Partage le même rendu de carte.

import { chercher, populaire, CATEGORIES, telecharger, getFavoris, basculerFavori, estFavori } from './biblio.js';
import { demarrerGlisser } from './drag.js';
import { on } from './events.js';

function carte(item, surFavori, surAjouter) {
  const el = document.createElement('div');
  el.className = 'bib-carte';
  el.dataset.id = item.id;
  const favActif = estFavori(item.id);
  el.innerHTML = `
    <div class="bib-apercu">
      ${item.apercu ? `<img src="${item.apercu}" alt="" referrerpolicy="no-referrer" />` : `<span>${item.type === 'image' ? '🖼' : '🎬'}</span>`}
      <span class="bib-source">${item.source}</span>
      ${item.duree_ms ? `<span class="bib-duree">${Math.round(item.duree_ms/1000)}s</span>` : ''}
    </div>
    <div class="bib-pied">
      <span class="bib-titre" title="${item.titre}">${item.titre}</span>
      <div class="bib-actions">
        <button class="bib-fav ${favActif ? 'actif' : ''}" title="Favori">★</button>
        <button class="bib-plus" title="Télécharger dans le projet">+</button>
      </div>
    </div>
  `;
  el.querySelector('.bib-fav').addEventListener('click', (e) => {
    e.stopPropagation();
    const actif = basculerFavori(item);
    e.target.classList.toggle('actif', actif);
    surFavori?.(actif);
  });
  el.querySelector('.bib-plus').addEventListener('click', async (e) => {
    e.stopPropagation();
    const bt = e.target;
    bt.disabled = true; bt.textContent = '⏳';
    try {
      const media = await telecharger(item);
      bt.textContent = '✓';
      surAjouter?.(media);
    } catch (err) {
      bt.disabled = false; bt.textContent = '+';
      alert(`Échec téléchargement : ${err.message || err}`);
    }
  });
  return el;
}

function barreRecherche(surLancer) {
  const b = document.createElement('div');
  b.className = 'bib-barre';
  b.innerHTML = `
    <input type="search" class="bib-q" placeholder="Rechercher des plans vidéo..." />
    <select class="bib-type">
      <option value="video">Vidéos</option>
      <option value="image">Images</option>
    </select>
    <button class="btn btn-primary bib-ok">Chercher</button>
  `;
  const q = b.querySelector('.bib-q');
  const tp = b.querySelector('.bib-type');
  const lancer = () => surLancer(q.value, tp.value);
  b.querySelector('.bib-ok').addEventListener('click', lancer);
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') lancer(); });
  return b;
}

export function monterBiblio(container) {
  let page = 1;
  let derniereQ = '';
  let dernierType = 'video';
  let charge = false;

  const barre = barreRecherche((q, type) => { derniereQ = q; dernierType = type; page = 1; afficher(); });
  const chips = document.createElement('div');
  chips.className = 'bib-chips';
  for (const c of CATEGORIES) {
    const b = document.createElement('button');
    b.className = 'bib-chip';
    b.textContent = c;
    b.addEventListener('click', () => {
      const q = barre.querySelector('.bib-q');
      q.value = c;
      derniereQ = c; page = 1; afficher();
    });
    chips.appendChild(b);
  }
  const liste = document.createElement('div');
  liste.className = 'bib-liste';
  const etat = document.createElement('div');
  etat.className = 'bib-etat';

  container.innerHTML = '';
  container.appendChild(barre);
  container.appendChild(chips);
  container.appendChild(etat);
  container.appendChild(liste);

  async function afficher() {
    liste.innerHTML = '';
    etat.textContent = 'Chargement…';
    try {
      const resultats = derniereQ.trim()
        ? await chercher(derniereQ, dernierType, page)
        : await populaire(dernierType, page);
      etat.textContent = derniereQ.trim()
        ? (resultats.length ? `${resultats.length} résultat(s) pour « ${derniereQ} »` : 'Aucun résultat.')
        : (resultats.length ? 'Populaires — clique une catégorie ou tape ton mot-clé.' : '');
      for (const item of resultats) liste.appendChild(carte(item));
    } catch (e) {
      if (String(e.message || e).includes('pas-de-cle')) {
        etat.innerHTML = 'Ajoute une clé <strong>Pexels</strong> (pexels.com/api) ou <strong>Pixabay</strong> (pixabay.com/api) dans Réglages, puis reviens ici.';
      } else {
        etat.textContent = `Pas de résultat (${e.message}).`;
      }
    }
  }

  // Pré-charger la première fois que l'onglet devient visible.
  function peutCharger() {
    return !charge && !container.hidden && container.offsetParent !== null;
  }
  function tenterCharger() {
    if (!peutCharger()) return;
    charge = true;
    afficher();
  }
  // Observe la visibilité (l'onglet est hidden au départ)
  tenterCharger();
  const obs = new MutationObserver(tenterCharger);
  obs.observe(container, { attributes: true, attributeFilter: ['hidden'] });
}

export function monterFavoris(container) {
  function rendre() {
    const favs = getFavoris();
    container.innerHTML = '';
    if (!favs.length) {
      const vide = document.createElement('div');
      vide.className = 'bib-etat';
      vide.textContent = 'Clique ★ sur un résultat pour l\'épingler ici.';
      container.appendChild(vide);
      return;
    }
    const liste = document.createElement('div');
    liste.className = 'bib-liste';
    for (const item of favs) liste.appendChild(carte(item, () => rendre()));
    container.appendChild(liste);
  }
  rendre();
  on('favoris:change', rendre);
}
